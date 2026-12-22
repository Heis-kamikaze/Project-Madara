import { atelierConfirm } from '../../lib/atelierConfirm'
import AtelierDate from '../../components/ui/AtelierDate'
import AtelierSelect from '../../components/ui/AtelierSelect'
import SkeletonImage from '../../components/ui/SkeletonImage'
import { IconArrow } from '../../components/icons'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAllConsultations, useUpdateConsultation } from '../../api/consultations'
import { useAuth } from '../../auth/useAuth'
import ErrorMessage from '../../components/ui/ErrorMessage'
import LoadMore from '../../components/ui/LoadMore'
import Loading, { PendingLabel } from '../../components/ui/Loading'
import StatusBadge from '../../components/ui/StatusBadge'
import { usePageTitle } from '../../hooks/usePageTitle'
import { formatDate, fromLocalInput, humanize, toLocalInput } from '../../lib/format'
import type { Consultation, ConsultationStatus } from '../../types/api'

function ConsultationRow({ c }: { c: Consultation }) {
  const { can } = useAuth()
  const update = useUpdateConsultation()
  const [when, setWhen] = useState(toLocalInput(c.scheduledAt ?? c.requestedSlot))
  const [notes, setNotes] = useState(c.adminNotes ?? '')
  const open = c.status === 'requested' || c.status === 'confirmed'

  return (
    <li>
      <details>
        <summary className="admin-record-summary">
          <span className="admin-summary-main"><strong>{humanize(c.type)}</strong><span>{c.userEmail ?? c.userId}</span><span>{formatDate(c.scheduledAt ?? c.requestedSlot,true)}</span></span><span className="admin-summary-side"><StatusBadge status={c.status}/></span>
        </summary>
        <p>
          Customer id: <code>{c.userId}</code>
        </p>
        {c.notes ? <p style={{ whiteSpace: 'pre-wrap' }}>{c.notes}</p> : null}
        {c.measurements ? (
          <ul data-anim="content-list">
            {Object.entries(c.measurements).map(([k, v]) => (
              <li key={k}>
                {k}: {v} cm
              </li>
            ))}
          </ul>
        ) : null}
        {c.referenceImageUrls.map((url) => (
          <SkeletonImage key={url} src={url} alt="Reference" width={120} />
        ))}

        {can('consultations:write') && open ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              update.mutate({ id: c.id, patch: { status: 'confirmed', scheduledAt: fromLocalInput(when), adminNotes: notes.trim() || null } })
            }}
          >
            <label>
              <span>Time</span>
              <AtelierDate value={when} onValueChange={setWhen} withTime required />
            </label>
            <label>
              <span>Internal notes</span>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} rows={2} />
            </label>
            <button type="submit" disabled={update.isPending}>
              {update.isPending ? <PendingLabel label="Updating consultation">{c.status === 'requested' ? 'Confirm time' : 'Reschedule'}</PendingLabel> : <>{c.status === 'requested' ? 'Confirm time' : 'Reschedule'}</>}
            </button>
            {c.status === 'confirmed' ? (
              <button type="button" disabled={update.isPending} onClick={() => update.mutate({ id: c.id, patch: { status: 'completed' } })}>
                {update.isPending ? <PendingLabel label="Updating consultation">Mark completed</PendingLabel> : <>Mark completed</>}
              </button>
            ) : null}
            <button
              type="button"
              disabled={update.isPending}
              onClick={async () => await atelierConfirm('Cancel this consultation?') && update.mutate({ id: c.id, patch: { status: 'cancelled' } })}
            >
              {update.isPending ? <PendingLabel label="Cancelling consultation">Cancel</PendingLabel> : <>Cancel</>}
            </button>
          </form>
        ) : null}
        {can('closet:manage') && c.isCustom && c.status !== 'cancelled' ? (
          <p>
            <Link to={`/admin/custom-pieces?userId=${encodeURIComponent(c.userId)}&consultationId=${encodeURIComponent(c.id)}`}><span className="inline-flex items-center gap-1">Create the custom piece <IconArrow /></span></Link>
          </p>
        ) : null}
        <ErrorMessage error={update.error} />
      </details>
    </li>
  )
}

export default function AdminConsultationsPage() {
  usePageTitle('Consultations · Admin')
  const [status, setStatus] = useState<ConsultationStatus | ''>('requested')
  const list = useAllConsultations(status || undefined)

  return (
    <div>
      <h1 data-anim="content">Consultations</h1>
      <label>
        <span>Status</span>
        <AtelierSelect value={status} onValueChange={(value) => setStatus(value as ConsultationStatus | '')}>
          <option value="">All</option>
          <option value="requested">To confirm</option>
          <option value="confirmed">Scheduled</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </AtelierSelect>
      </label>
      {list.isLoading ? <Loading variant="admin-consultations" /> : null}
      <ErrorMessage error={list.error} />
      <ul data-anim="content-list">
        {list.items.map((c) => (
          <ConsultationRow key={c.id} c={c} />
        ))}
      </ul>
      {!list.isLoading && !list.error && list.items.length === 0 ? <p>Nothing here.</p> : null}
      <LoadMore hasNextPage={!!list.hasNextPage} isFetchingNextPage={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()} />
    </div>
  )
}
