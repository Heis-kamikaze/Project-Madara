import type { Transaction } from 'firebase-admin/firestore';
import { FieldValue, adminAuth, db } from '../../config/firebase';
import { notFound } from '../../lib/errors';
import { snapToObject } from '../../lib/firestore';
import { logger } from '../../lib/logger';
import { renderEmail, sendEmail } from '../../lib/mailer';
import { env } from '../../config/env';
import type { InboxMessage, InboxType } from '../../types/models';

const inboxOf = (uid: string) => db.collection('users').doc(uid).collection('inbox');

export interface NewMessage {
  type: InboxType;
  title: string;
  body: string;
  link?: string | null;
}

async function emailFor(uid: string): Promise<string | null> {
  const profile = await db.collection('users').doc(uid).get();
  const fromProfile = profile.data()?.email as string | undefined;
  if (fromProfile) return fromProfile;
  try {
    return (await adminAuth.getUser(uid)).email ?? null;
  } catch {
    return null;
  }
}


const outbox = db.collection('emailOutbox');
export function enqueueMessage(tx: Transaction, uid: string, message: NewMessage, id: string, mirrorToEmail = true): string {
  tx.set(inboxOf(uid).doc(id), { ...message, link: message.link ?? null, read: false, emailedAt: null, createdAt: FieldValue.serverTimestamp() });
  if (mirrorToEmail) tx.set(outbox.doc(id), { uid, message: { ...message, link: message.link ?? null }, attempts: 0, nextAttemptAt: Date.now(), state: 'pending', createdAt: FieldValue.serverTimestamp() });
  return id;
}

export async function sendMessage(uid: string, message: NewMessage, opts: { mirrorToEmail?: boolean } = {}): Promise<string> {
  const id = outbox.doc().id;
  await db.runTransaction(async tx => { enqueueMessage(tx, uid, message, id, opts.mirrorToEmail !== false); });
  return id;
}

/** Bounded, lease-based worker. SMTP is at-least-once; a crash after send may duplicate email. */
export async function deliverOutbox() {
  if (!env.SMTP_HOST) return { sent: 0, skipped: 'SMTP not configured' };
  const due = await outbox.where('nextAttemptAt', '>', 0).where('nextAttemptAt', '<=', Date.now()).orderBy('nextAttemptAt').limit(20).get();
  let sent = 0, checked = 0;
  const deadline = Date.now() + 15_000;
  for (const doc of due.docs) {
    if (Date.now() >= deadline) break;
    checked++;
    const lease = await db.runTransaction(async tx => {
      const snap = await tx.get(doc.ref); const row = snap.data();
      if (!row || row.nextAttemptAt <= 0 || row.nextAttemptAt > Date.now()) return null;
      const attempt = (row.attempts ?? 0) + 1;
      tx.update(doc.ref, { attempts: attempt, nextAttemptAt: Date.now() + 120000, state: 'sending' });
      return { uid: row.uid as string, message: row.message as NewMessage, attempt };
    });
    if (!lease) continue;
    let error: unknown = null;
    try {
      const to = await emailFor(lease.uid);
      if (!to) throw Error('No recipient email');
      const message = lease.message;
      const link = message.link ? `${env.APP_BASE_URL.replace(/\/$/, '')}${message.link}` : undefined;
      if (!(await sendEmail({ to, subject: message.title, ...renderEmail(message.title, message.body, link), messageId: `<${doc.id}@aradam-outbox>` }))) throw Error('SMTP unavailable');
    } catch (err) { error = err; logger.warn('Outbox delivery failed', err); }
    const committed = await db.runTransaction(async tx => {
      const current = await tx.get(doc.ref);
      if (current.data()?.attempts !== lease.attempt || current.data()?.state !== 'sending') return false;
      const inboxRef = inboxOf(lease.uid).doc(doc.id);
      const message = await tx.get(inboxRef);
      if (!error) {
        tx.update(doc.ref, { state: 'sent', nextAttemptAt: 0, sentAt: FieldValue.serverTimestamp() });
        if (message.exists) tx.update(inboxRef, { emailedAt: FieldValue.serverTimestamp() });

      } else {
        const dead = lease.attempt >= 8;
        tx.update(doc.ref, { state: dead ? 'failed' : 'pending', nextAttemptAt: dead ? 0 : Date.now() + Math.min(3600000, 30000 * 2 ** lease.attempt) });
      }
      return !error;
    });
    if (committed) sent++;
  }
  return { sent, checked };
}

export async function list(uid: string, opts: { unreadOnly: boolean; limit: number }): Promise<InboxMessage[]> {
  const base = opts.unreadOnly ? inboxOf(uid).where('read', '==', false) : inboxOf(uid);
  const snaps = await base.orderBy('createdAt', 'desc').limit(opts.limit).get();
  return snaps.docs.map((d) => snapToObject<InboxMessage>(d));
}

export async function unreadCount(uid: string): Promise<number> {
  const agg = await inboxOf(uid).where('read', '==', false).count().get();
  return agg.data().count;
}

export async function markRead(uid: string, id: string): Promise<void> {
  const ref = inboxOf(uid).doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw notFound('Message not found');
  await ref.update({ read: true });
}

export async function markAllRead(uid: string): Promise<number> {
  const snaps = await inboxOf(uid).where('read', '==', false).limit(400).get();
  if (snaps.empty) return 0;
  const batch = db.batch();
  snaps.docs.forEach((d) => batch.update(d.ref, { read: true }));
  await batch.commit();
  return snaps.size;
}

export async function remove(uid: string, id: string): Promise<void> {
  const ref = inboxOf(uid).doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw notFound('Message not found');
  await ref.delete();
}
