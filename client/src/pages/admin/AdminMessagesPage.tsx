import AtelierSelect from '../../components/ui/AtelierSelect'
import { PendingLabel } from '../../components/ui/Loading'
import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useSendMessage } from '../../api/inbox'
import ErrorMessage from '../../components/ui/ErrorMessage'
import Field from '../../components/ui/Field'
import { usePageTitle } from '../../hooks/usePageTitle'
import type { InboxType } from '../../types/api'

/** Send a customer a message (production update, fitting appointment…). It is also emailed to them. */
export default function AdminMessagesPage() {
  usePageTitle('Messages · Admin')
  const location = useLocation()
  const candidate = location.state?.pieceReminder as { userId?: unknown; title?: unknown; code?: unknown } | undefined
  const reminder = typeof candidate?.userId === 'string' && typeof candidate.title === 'string' && typeof candidate.code === 'string' ? { userId: candidate.userId, title: candidate.title, code: candidate.code } : undefined
  return <MessageComposer key={location.key} reminder={reminder} returnTo={location.state?.fromPieceMap === 'world' ? '/world' : '/admin/piece-map'} />
}

function MessageComposer({ reminder, returnTo }: { reminder?: { userId: string; title: string; code: string }; returnTo: string }) {
  const send = useSendMessage()
  const [userId, setUserId] = useState(reminder?.userId ?? '')
  const [type, setType] = useState<InboxType>(reminder ? 'production' : 'general')
  const [title, setTitle] = useState(reminder ? 'Authenticate your Aradam piece' : '')
  const [body, setBody] = useState(reminder ? `We hope you are enjoying ${reminder.title.slice(0, 200)}. If you have received your piece and have not yet authenticated it, scan the QR on its packaging to add it to your private closet. Please contact us if you need any help.` : '')
  const [link, setLink] = useState(reminder ? '/closet' : '')
  const [email, setEmail] = useState(true)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    try {
      await send.mutateAsync({
        userId: userId.trim(),
        type,
        title: title.trim(),
        body: body.trim(),
        link: link.trim() || undefined,
        mirrorToEmail: email,
        ...(reminder ? { pieceCodeId: reminder.code } : {}),
      })
    } catch { return } // Global toast and inline error report the failure.
    setTitle('')
    setBody('')
    setLink('')
  }

  return (
    <div>
      <h1 data-anim="content">Message a customer</h1>
      {reminder ? <div className="mb-4 space-y-2 text-xs text-ink-soft"><Link to={returnTo} className="underline">Back to piece map</Link><p>Review the recipient and reminder before sending. Nothing has been sent automatically.</p></div> : null}
      <form data-anim="content" onSubmit={onSubmit}>
        <Field label="Customer id">
          <input value={userId} readOnly={!!reminder} onChange={(e) => setUserId(e.target.value)} required />
        </Field>
        <Field label="Type">
          <AtelierSelect value={type} onValueChange={(value) => setType(value as InboxType)}>
            <option value="general">General</option>
            <option value="production">Production update</option>
            <option value="consultation">Fitting / consultation</option>
            <option value="order">Order</option>
          </AtelierSelect>
        </Field>
        <Field label="Title">
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required />
        </Field>
        <Field label="Message">
          <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} rows={5} required />
        </Field>
        <Field label="Link inside the site (optional)" hint="Starts with /, e.g. /closet">
          <input value={link} onChange={(e) => setLink(e.target.value)} maxLength={200} pattern="/.*" />
        </Field>
        <label>
          <input type="checkbox" checked={email} onChange={(e) => setEmail(e.target.checked)} /> Also send by email
        </label>
        <button type="submit" disabled={send.isPending}>
          {send.isPending ? <PendingLabel label="Sending…">Send</PendingLabel> : 'Send'}
        </button>
        {send.isSuccess ? <p role="status">Sent.</p> : null}
        <ErrorMessage error={send.error} />
      </form>
    </div>
  )
}
