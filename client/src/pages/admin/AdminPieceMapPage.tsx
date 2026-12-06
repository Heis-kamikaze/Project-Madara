import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAssignPiece, usePieceCodes, usePieceSummary, type PieceCode } from '../../api/pieceMap'
import { useAuth } from '../../auth/useAuth'
import { IconMail, IconRefresh, IconLink } from '../../components/icons'
import OrderWorldMap from '../../components/map/OrderWorldMap'
import ErrorMessage from '../../components/ui/ErrorMessage'
import Loading from '../../components/ui/Loading'
import { usePageTitle } from '../../hooks/usePageTitle'
import { countryMarkers } from '../../lib/orderMap'
import { usePageMotion } from '../../lib/usePageMotion'

function Assignment({ piece, initialOrder }: { piece?: PieceCode; initialOrder: string }) {
  const [code, setCode] = useState(piece?.id ?? '')
  const [orderId, setOrderId] = useState(initialOrder)
  const assign = useAssignPiece()
  function submit(event: FormEvent) {
    event.preventDefault()
    assign.mutate({ code: code.trim().toUpperCase(), orderId: orderId.trim() })
  }
  return <form onSubmit={submit} className="mt-3 space-y-2">
    <p className="text-[11px] text-ink-soft">Only assign the QR actually packed with this order. This reserves the code for its purchaser.</p>
    {!piece ? <label className="text-xs">Printed QR code<input value={code} onChange={(event) => setCode(event.target.value)} required maxLength={40} /></label> : null}
    <label className="text-xs">Order ID<input value={orderId} onChange={(event) => setOrderId(event.target.value)} required maxLength={1500} /></label>
    <button type="submit" disabled={assign.isPending || !code.trim() || !orderId.trim()} className="btn btn-outline btn-sm inline-flex items-center gap-2"><IconLink />{assign.isPending ? 'Assigning…' : 'Assign to order'}</button>
    <ErrorMessage error={assign.error} />
  </form>
}

function Registry({ uid }: { uid: string }) {
  const { can } = useAuth()
  const [params] = useSearchParams()
  const [status, setStatus] = useState<PieceCode['status']>('unclaimed')
  const [knownOnly, setKnownOnly] = useState(false)
  const summary = usePieceSummary(uid)
  const codes = usePieceCodes(uid, status)
  const failed = summary.isError || codes.isError
  const info = failed ? undefined : summary.data?.data
  const entries = failed ? [] : codes.data?.pages.flatMap((page) => page.data) ?? []
  const markers = countryMarkers(info?.regions ?? [])
  const mapped = markers.reduce((sum, marker) => sum + marker.count, 0)
  const displayed = status === 'unclaimed' && knownOnly ? entries.filter((entry) => !!entry.ownerUid) : entries
  return <div className="space-y-5">
    <p className="max-w-2xl text-xs leading-relaxed text-ink-soft">Authenticity confirmations, not orders. The map shows only locations owners chose to share at country level. Individual claim locations were never collected.</p>
    {summary.isLoading || codes.isLoading ? <Loading label="Loading piece registry…" /> : null}
    <ErrorMessage error={summary.error ?? codes.error} />
    <button type="button" className="btn btn-outline btn-sm inline-flex items-center gap-2" onClick={() => { void summary.refetch(); void codes.refetch() }} disabled={summary.isFetching || codes.isFetching}><IconRefresh /> Refresh registry</button>
    {failed ? null : <>
      {info ? <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{[{ label: 'Confirmed pieces', count: info.confirmed }, { label: 'Unconfirmed QR codes', count: info.unconfirmed }, { label: 'Shared locations', count: mapped }].map((stat) => <div key={stat.label} className="rounded-lg border border-line bg-card p-4"><p className="text-2xl tabular-nums">{stat.count.toLocaleString()}</p><p className="eyebrow mt-1">{stat.label}</p></div>)}</div> : null}
      <div className="on-dark rounded-xl bg-dark-surface p-4 text-on-dark"><h2 className="mb-3 text-lg">Confirmed pieces · shared countries</h2><OrderWorldMap markers={markers} precise={false} subject="piece" />{info && !markers.length ? <p className="mt-3 text-xs text-white/70">No shared country locations yet.</p> : null}</div>
      <div className="flex flex-wrap gap-2" aria-label="Registry status">{(['unclaimed', 'claimed'] as const).map((value) => <button key={value} type="button" aria-pressed={status === value} className={`btn btn-sm ${status === value ? '' : 'btn-outline'}`} onClick={() => setStatus(value)}>{value === 'claimed' ? 'Confirmed pieces' : 'Unconfirmed pieces'}</button>)}</div>
      {status === 'unclaimed' && can('orders:read') ? <details open={!!params.get('orderId')} className="rounded-lg border border-line bg-card p-4"><summary className="cursor-pointer text-sm font-medium">Assign a printed QR directly to an order</summary><Assignment key={params.get('orderId') ?? ''} initialOrder={params.get('orderId') ?? ''} /></details> : null}
      {status === 'unclaimed' ? <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={knownOnly} onChange={(event) => setKnownOnly(event.target.checked)} /> Show known owners in loaded results only</label> : null}
      <p className="text-xs text-ink-soft">{entries.length} records loaded. {status === 'unclaimed' ? 'Unassigned QR codes are not evidence of an unconfirmed owner. Assign the physical QR to its actual order first. Reminders are sent only after staff review.' : 'Confirmed codes are listed independently of anonymous map counts.'}</p>
      <ul className="space-y-3">{displayed.map((piece) => <li key={piece.id} className="rounded-lg border border-line bg-card p-4">
        <p className="eyebrow">{piece.status === 'claimed' ? 'Confirmed' : piece.ownerUid ? 'Owner known' : 'Unassigned QR'}</p><h3 className="mt-1 text-sm font-medium">{piece.title}</h3><p className="mt-1 break-all font-mono text-[11px] text-ink-soft">{piece.id}</p>
        {piece.status === 'claimed' ? <p className="mt-2 text-xs text-ink-soft">{piece.claimedAt ? new Date(piece.claimedAt).toLocaleDateString() : 'Claimed'}</p> : piece.ownerUid ? <>
          <p className="mt-2 break-all text-xs text-ink-soft">Customer ID: {piece.ownerUid}</p>
          {can('inbox:send') ? <Link className="btn btn-outline btn-sm mt-3 inline-flex items-center gap-2" to="/admin/messages" state={{ pieceReminder: { userId: piece.ownerUid, title: piece.title, code: piece.id } }}><IconMail /> Message owner</Link> : <p className="mt-2 text-xs text-ink-soft">Messaging permission required.</p>}
        </> : piece.productId && can('orders:read') ? <Assignment piece={piece} initialOrder={params.get('orderId') ?? ''} /> : <p className="mt-2 text-xs text-ink-soft">No confirmed recipient. Do not send a reminder.</p>}
      </li>)}</ul>
      {!codes.isLoading && !displayed.length ? <p className="text-xs text-ink-soft">No matching records in the loaded pages.</p> : null}
      {codes.hasNextPage ? <button type="button" className="btn btn-outline btn-sm" disabled={codes.isFetchingNextPage} onClick={() => void codes.fetchNextPage()}>{codes.isFetchingNextPage ? 'Loading…' : 'Load more records'}</button> : null}
    </>}
  </div>
}

export default function AdminPieceMapPage() {
  usePageTitle('Piece map · Admin')
  const { status, firebaseUser, me, can } = useAuth()
  const root = usePageMotion()
  const uid = firebaseUser?.uid
  return <section ref={root} className="space-y-5"><div data-anim="reveal"><p className="eyebrow">Atelier registry</p><h1 className="mt-2 text-2xl">Piece map</h1></div>{status === 'signedIn' && uid && me?.uid === uid && can('authenticity:manage') ? <Registry uid={uid} key={uid} /> : <p>Authorized staff only.</p>}</section>
}
