import AtelierSelect from '../../components/ui/AtelierSelect'
import { useState } from 'react'
import { useAllConversations, useUpdateConversation } from '../../api/support'
import { useAuth } from '../../auth/useAuth'
import AdminChatSheet from '../../components/support/AdminChatSheet'
import ChatThread from '../../components/support/ChatThread'
import ErrorMessage from '../../components/ui/ErrorMessage'
import LoadMore from '../../components/ui/LoadMore'
import Loading, { PendingLabel } from '../../components/ui/Loading'
import { usePageTitle } from '../../hooks/usePageTitle'
import type { SupportConversation } from '../../types/api'
import { formatDate } from '../../lib/format'

export default function AdminSupportPage() {
  usePageTitle('Support · Admin')
  const { can } = useAuth()
  const [status, setStatus] = useState<'open' | 'resolved'>('open')
  const [selected, setSelected] = useState<SupportConversation | null>(null)
  const list = useAllConversations(status)
  const update = useUpdateConversation()
  const active = selected ? list.items.find((c) => c.id === selected.id) ?? selected : null
  const canReply = can('support:reply')

  return (
    <div>
      <h1 data-anim="content">Support chats</h1>
      <label>
        <span>Show</span>
        <AtelierSelect
          value={status}
          onValueChange={(value) => {
            setStatus(value as 'open' | 'resolved')
            setSelected(null)
          }}
        >
          <option value="open">Open</option>
          <option value="resolved">Resolved</option>
        </AtelierSelect>
      </label>

      {list.isLoading ? <Loading variant="rows" /> : null}
      <ErrorMessage error={list.error ?? update.error} />

      <div>
        <ul data-anim="content-list" aria-label="Conversations">
          {list.items.map((c) => (
            <li key={c.id}>
              <button type="button" aria-haspopup="dialog" aria-current={c.id === active?.id} onClick={() => setSelected(c)}>
                <strong>{c.userName ?? 'Customer'}</strong> · {c.mode === 'ai' ? 'with assistant' : 'with team'} — {c.lastMessagePreview}
              </button>{' '}
              <small>{formatDate(c.lastMessageAt, true)}</small>
            </li>
          ))}
        </ul>
        {!list.isLoading && list.items.length === 0 ? <p>No {status} conversations.</p> : null}
        <LoadMore hasNextPage={!!list.hasNextPage} isFetchingNextPage={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()} />

        {active ? (
          <AdminChatSheet key={active.id} title={active.userName ?? 'Customer'} onClose={() => setSelected(null)}>
            <div className="flex shrink-0 items-center justify-between gap-3 text-[12px]">
              <span className="text-ink-soft">{active.status === 'open' ? 'Open' : 'Resolved'} · {active.mode === 'ai' ? 'Assistant' : 'Team'}</span>
            {canReply ? (
              <button
                type="button"
                disabled={update.isPending}
                onClick={() => update.mutate({ id: active.id, patch: { status: active.status === 'open' ? 'resolved' : 'open' } }, { onSuccess: (res) => setSelected((prev) => prev?.id === res.data.id ? res.data : prev) })}
              >
                {update.isPending ? <PendingLabel label="Updating conversation">{active.status === 'open' ? 'Mark resolved' : 'Reopen'}</PendingLabel> : <>{active.status === 'open' ? 'Mark resolved' : 'Reopen'}</>}
              </button>
            ) : null}
            </div>
            <ErrorMessage error={update.error} />
            <ChatThread conversation={active} staff tone="light" fill readOnly={!canReply || active.status === 'resolved'} />
          </AdminChatSheet>
        ) : null}
      </div>
    </div>
  )
}
