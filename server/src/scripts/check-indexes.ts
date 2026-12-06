/** Read-only Firestore query probes. Run with an authorized service account in the intended project.
 * No document contents or IDs are printed. --sample-fields adds bounded schema checks.
 */
import { FieldPath, type Query, Timestamp } from 'firebase-admin/firestore';
import { db, AggregateField } from '../config/firebase';
import { env } from '../config/env';
import { describeFirebaseError } from '../lib/firebaseErrors';
import { withTimeout } from '../lib/firestoreCheck';

const probeUid = '__index_probe__';
const orders = db.collection('orders');
const consultations = db.collection('consultations');
const posts = db.collection('posts');
const conversations = db.collection('supportConversations');
const inbox = db.collection('users').doc(probeUid).collection('inbox');
const probes: Record<string, () => Promise<unknown>> = {};
const list = (label: string, q: Query) => { probes[label] = () => q.limit(1).get(); };
const count = (label: string, q: Query) => { probes[label] = () => q.count().get(); };

list('orders / mine', orders.where('userId', '==', probeUid).orderBy('createdAt', 'desc'));
list('orders / status', orders.where('status', '==', 'pending_payment').orderBy('createdAt', 'desc'));
list('orders / stale job', orders.where('status', '==', 'pending_payment').where('createdAt', '<', Timestamp.now()).orderBy('createdAt', 'desc'));
list('orders / payment reference', orders.where('paymentReference', '==', probeUid));
list('orders / prior payment reference', orders.where('paymentReferences', 'array-contains', probeUid));
list('orders / map regions', orders.where('paymentStatus', '==', 'paid').orderBy(FieldPath.documentId()).select('paymentStatus','status','shippingAddress.country'));
list('orders / private map', orders.where('paymentStatus', '==', 'paid').orderBy(FieldPath.documentId()).select('status','paymentStatus','shippingAddress','orderNumber'));
probes['overview / paid revenue'] = () => orders.where('paymentStatus', '==', 'paid').aggregate({ revenueNgn: AggregateField.sum('totalNgn') }).get();
count('overview / paid count', orders.where('paymentStatus', '==', 'paid'));
count('overview / orders count', orders);
for (const [col, field, values] of [
  ['orders', 'status', ['pending_payment', 'needs_attention']],
  ['products', 'status', ['active', 'sold_out']],
  ['collections', 'status', ['active', 'archived']],
  ['consultations', 'status', ['requested', 'confirmed']],
  ['supportConversations', 'status', ['open']],
  ['users', 'role', ['customer']],
  ['authenticityCodes', 'status', ['claimed', 'unclaimed']],
] as const) for (const value of values) count(`${col} / count ${value}`, db.collection(col).where(field, '==', value));
list('consultations / mine', consultations.where('userId', '==', probeUid).orderBy('createdAt', 'desc'));
list('consultations / status', consultations.where('status', '==', 'requested').orderBy('createdAt', 'desc'));
count('consultations / open per user', consultations.where('userId', '==', probeUid).where('status', 'in', ['requested', 'confirmed']));
list('posts / public', posts.where('status', '==', 'published').orderBy('publishedAt', 'desc'));
list('posts / type', posts.where('status', '==', 'published').where('type', '==', probeUid).orderBy('publishedAt', 'desc'));
list('support / mine', conversations.where('userId', '==', probeUid).orderBy('lastMessageAt', 'desc'));
list('support / status', conversations.where('status', '==', 'open').orderBy('lastMessageAt', 'desc'));
list('piece codes / status', db.collection('authenticityCodes').where('status', '==', 'unclaimed').orderBy('createdAt', 'desc'));
list('piece codes / assignment', db.collection('authenticityCodes').where('orderId', '==', probeUid));
list('users / role', db.collection('users').where('role', '==', 'customer').orderBy('createdAt', 'desc'));
list('inbox / unread', inbox.where('read', '==', false).orderBy('createdAt', 'desc'));
count('inbox / unread count', inbox.where('read', '==', false));
list('inbox / all', inbox.orderBy('createdAt', 'desc'));
for (const col of ['orders', 'users', 'consultations', 'authenticityCodes', 'auditLogs']) list(`${col} / createdAt`, db.collection(col).orderBy('createdAt','desc'));
list('support / all', conversations.orderBy('lastMessageAt','desc'));
list('support / messages asc', conversations.doc(probeUid).collection('messages').orderBy('createdAt','asc'));
list('support / messages desc', conversations.doc(probeUid).collection('messages').orderBy('createdAt','desc'));
list('community / comments', posts.doc(probeUid).collection('comments').orderBy('createdAt','asc'));
list('closet / addedAt', db.collection('users').doc(probeUid).collection('closet').orderBy('addedAt','desc'));
list('products / collection', db.collection('products').where('collectionId','==',probeUid));
list('products / status', db.collection('products').where('status','in',['active','sold_out']));
list('collections / status', db.collection('collections').where('status','in',['active','archived']));
for (const col of ['products','collections']) list(`${col} / slug`, db.collection(col).where('slug','==',probeUid));
list('team / parent', db.collection('team').where('parentId','==',probeUid));
list('museum / published', db.collection('museum').where('published','==',true));

const schemaFields: Record<string, string[]> = {
  orders: ['userId','status','paymentStatus','createdAt','totalNgn'],
  users: ['role','createdAt'], products: ['status','createdAt'], collections: ['status','createdAt'],
  consultations: ['userId','status','createdAt'], posts: ['status','type','publishedAt'],
  supportConversations: ['userId','status','lastMessageAt'], authenticityCodes: ['status','createdAt'], auditLogs: ['createdAt'],
};
async function main() {
  console.log(`Read-only query probes for Firebase project ${env.FIREBASE_PROJECT_ID}`);
  let failed = 0;
  const jobs = Object.entries(probes);
  for (let i=0; i<jobs.length; i+=4) await Promise.all(jobs.slice(i,i+4).map(async ([name, run]) => {
    try { await withTimeout(run(), 10000, name); console.log(`PASS ${name}`); }
    catch (e) { failed++; const f=describeFirebaseError(e); console.error(`FAIL ${name}: ${f?.code ?? 'QUERY_FAILED'} — ${f?.hint ?? (e as Error).message}`); }
  }));
  if (process.argv.includes('--sample-fields')) {
    console.log('Field audit: first 200 documents per root collection by document ID (not exhaustive).');
    for (const [col, fields] of Object.entries(schemaFields)) {
      try {
        const page = await withTimeout(db.collection(col).orderBy(FieldPath.documentId()).limit(200).select(...fields).get(), 10000, col);
        const invalid: Record<string,number> = Object.fromEntries(fields.map(f=>[f,0]));
        for (const doc of page.docs) for (const field of fields) {
          const v: unknown=doc.get(field);
          const ok = field === 'totalNgn' ? typeof v === 'number' && Number.isFinite(v) : field.endsWith('At') ? v instanceof Timestamp : typeof v === 'string' && v.length > 0;
          if (!ok) invalid[field]++;
        }
        console.log(`${col}: ${page.size} sampled; missing/invalid ${JSON.stringify(invalid)}`);
      } catch(e) { failed++; console.error(`FAIL ${col} field audit: ${describeFirebaseError(e)?.hint ?? (e as Error).message}`); }
    }
  }
  console.log(`${jobs.length} query probes; ${failed} failure(s), including optional sampling failures. Zero-result probes test query execution, not data completeness.`);
  process.exitCode = failed ? 1 : 0;
}
void main().catch(e => { console.error('Index check failed:', e instanceof Error ? e.message : 'Unknown error'); process.exitCode=1; });
