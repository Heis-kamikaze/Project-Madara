import { useOrderMapPoints, useOrderMapRegions } from '../api/orderMap'
import { useAuth } from '../auth/useAuth'
import PieceRegistry from '../components/map/PieceRegistry'
import OrderWorldMap from '../components/map/OrderWorldMap'
import ErrorMessage from '../components/ui/ErrorMessage'
import Loading, { PendingLabel } from '../components/ui/Loading'
import { usePageTitle } from '../hooks/usePageTitle'
import { countryMarkers, preciseMarkers } from '../lib/orderMap'
import { usePageMotion } from '../lib/usePageMotion'

const count = (n: unknown): number | undefined => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : undefined
const format = (n: number) => n.toLocaleString('en-NG')

function PublicOrderMap() {
  const query = useOrderMapRegions()
  const markers = countryMarkers(query.isError ? [] : query.data?.data ?? [])
  const total = count(query.data?.meta?.total) ?? markers.reduce((sum, marker) => sum + marker.count, 0)
  const unknown = count(query.data?.meta?.unknownCountryCount) ?? 0
  return (
    <>
      <p className="max-w-xl text-xs leading-relaxed text-white/75 lg:text-sm">Follow Aradam around the world. Each gold indicator represents the number of orders shipped or destined for a country; customer addresses and coordinates are never shown here.</p>
      {query.isLoading ? <Loading variant="map" label="Loading order destinations…" /> : null}
      <ErrorMessage error={query.error} />
      {query.isError ? <button type="button" className="rounded-full border border-white/20 px-4 py-2 text-xs" onClick={() => void query.refetch()}>Retry order map</button> : null}
      {!query.isError && query.isSuccess ? <div className="flex flex-wrap gap-2 text-xs"><span className="rounded-full bg-white/10 px-4 py-2">{format(total)} orders</span><span className="rounded-full bg-white/10 px-4 py-2">{format(markers.length)} countries</span></div> : null}
      {!query.isLoading ? <OrderWorldMap markers={markers} precise={false} /> : null}
      {query.isSuccess && !markers.length ? <p className="text-xs text-white/70">No country-level order locations are available yet.</p> : null}
      {query.isSuccess && unknown > 0 ? <p className="text-xs text-white/70">{format(unknown)} orders have no recognized country and are not plotted.</p> : null}
    </>
  )
}

/** Mounted only for the authenticated account with the existing orders:read permission. */
function StaffOrderMap({ uid }: { uid: string }) {
  const query = useOrderMapPoints(uid)
  // Fail closed on any fetch error, including permission revocation; do not render stale private points.
  const markers = preciseMarkers(query.isError ? [] : query.data?.pages.flatMap((page) => page.data) ?? [])
  const plotted = markers.reduce((sum, marker) => sum + marker.count, 0)
  const pages = query.data?.pages ?? []
  const scanned = pages.reduce((sum, page) => sum + (count(page.meta?.scannedEligibleCount) ?? 0), 0)
  const missing = pages.reduce((sum, page) => sum + (count(page.meta?.missingCoordinatesCount) ?? 0), 0)
  return (
    <>
      <p className="max-w-xl text-xs leading-relaxed text-white/75 lg:text-sm">Staff view · confidential shipping coordinates. Pins use verified latitude and longitude, not country estimates. Identical coordinates share a pin.</p>
      {query.isLoading ? <Loading variant="map" label="Loading staff order locations…" /> : null}
      <ErrorMessage error={query.error} />
      {query.isError ? <button type="button" className="rounded-full border border-white/20 px-4 py-2 text-xs" onClick={() => void query.refetch()}>Retry staff map</button> : null}
      {query.isSuccess ? <div className="flex flex-wrap gap-2 text-xs"><span className="rounded-full bg-white/10 px-4 py-2">{format(plotted)} / {format(scanned)} loaded orders plotted</span><span className="rounded-full bg-white/10 px-4 py-2">{format(markers.length)} distinct locations</span></div> : null}
      {query.isLoading ? null : query.isError ? <PublicOrderMap /> : <OrderWorldMap markers={markers} precise />}
      {query.isSuccess && missing > 0 ? <p className="text-xs text-white/70">{format(missing)} loaded orders do not have verified coordinates and are not plotted.</p> : null}
      {query.isSuccess && !markers.length && !query.hasNextPage ? <p className="text-xs text-white/70">No verified order coordinates are available yet.</p> : null}
      {query.isSuccess && query.hasNextPage ? <button type="button" disabled={query.isFetchingNextPage} className="rounded-full border border-white/20 px-4 py-2 text-xs disabled:opacity-50" onClick={() => void query.fetchNextPage()}>{query.isFetchingNextPage ? <PendingLabel label="Loading…">Load more orders</PendingLabel> : 'Load more orders'}</button> : null}
    </>
  )
}

export default function WorldPage() {
  usePageTitle('World of Aradam')
  const { status, firebaseUser, me, isStaff, can } = useAuth()
  const uid = firebaseUser?.uid
  const authorizedStaff = status === 'signedIn' && !!uid && me?.uid === uid && isStaff
  const precise = authorizedStaff && can('orders:read')
  const registry = authorizedStaff && can('authenticity:manage')
  // Animate the heading only: an interactive map should not shift underneath the pointer on scroll.
  const motionRoot = usePageMotion()
  return (
    <section ref={motionRoot} className="pt-2 lg:pt-6">
      <div className="on-dark space-y-4 rounded-[22px] bg-dark-surface p-4 text-on-dark lg:p-8">
        <div data-anim="reveal">
          <p className="text-[10px] uppercase tracking-[0.18em] text-white/60">{precise ? 'Staff · order locations' : 'A global presence'}</p>
          <h1 className="mt-1 font-serif text-2xl lg:text-4xl">World of Aradam</h1>
        </div>
        {precise && uid ? <StaffOrderMap key={uid} uid={uid} /> : <PublicOrderMap />}
      </div>
      {registry && uid ? <section className="mt-6 space-y-4 rounded-[22px] border border-line bg-card p-4 lg:mt-8 lg:p-8" aria-labelledby="world-piece-registry">
        <div><p className="eyebrow">Staff · private registry</p><h2 id="world-piece-registry" className="mt-1 text-xl lg:text-2xl">Piece claims &amp; owner messaging</h2></div>
        <PieceRegistry key={uid} uid={uid} world />
      </section> : null}
    </section>
  )
}
