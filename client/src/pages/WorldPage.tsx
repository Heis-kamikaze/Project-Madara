import { SkeletonBlock } from '../components/ui/Loading'
import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useOrderMapPoints, useOrderMapRegions } from '../api/orderMap'
import { useAuth } from '../auth/useAuth'
import YarnGlobe from '../components/map/YarnGlobe'
import { usePageTitle } from '../hooks/usePageTitle'
import { countryMarkers, preciseMarkers, type MapMarker } from '../lib/orderMap'

const format = (n: number) => n.toLocaleString('en')
const count = (n: unknown) => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : 0
function WorldExperience({ markers, precise, loading, refreshing, failed, retry, total, missing, children }: {
  markers: MapMarker[]; precise: boolean; loading: boolean; refreshing: boolean; failed: boolean; retry: () => void; total: number; missing: number; children?: ReactNode
}) {
  return <section className="world-page" aria-labelledby="world-title">
    <div className="world-copy"><p className="world-kicker">The house of Aradam / 01</p><h1 id="world-title" data-anim="content">A world<br/> woven together.</h1><p>From our atelier to yours. Discover the places our pieces call home.</p>
      <div className="world-metrics" aria-live="polite"><div><strong>{loading ? <SkeletonBlock className="world-metric-skeleton"/> : failed ? '—' : format(total)}</strong><span>{precise ? 'Loaded purchases' : 'Purchases'}</span></div><div><strong>{loading ? <SkeletonBlock className="world-metric-skeleton"/> : failed ? '—' : format(markers.length)}</strong><span>{precise ? 'Verified locations' : 'Countries'}</span></div></div>
      <p className="world-caption">{precise ? 'Private staff view. Only verified order coordinates appear.' : 'Gold pins indicate paid-order destinations at country level. No private addresses are displayed.'}</p>
      <div className="world-actions"><button type="button" onClick={retry} disabled={refreshing}>{refreshing ? 'Refreshing…' : 'Refresh locations'}</button><Link to={precise ? '/world' : '/collections'}>{precise ? 'Public globe' : 'Discover collections'} ↗</Link></div>
      {loading && <p role="status">Loading purchase locations…</p>}{failed && <p role="alert">Locations could not be loaded. Refresh to try again.</p>}{!loading&&!failed&&!markers.length&&<p role="status">No purchase locations are available yet.</p>}{!loading&&!failed&&missing>0&&<p>{format(missing)} purchases have no {precise ? 'verified coordinates' : 'recognized country'} and are not plotted.</p>}
      {children}
    </div><div className="world-visual"><p className="world-kicker">The Aradam atlas · {precise ? 'Private' : 'Global'}</p><YarnGlobe markers={markers} precise={precise}/><p className="world-caption">Drag to rotate · Up to 3 pins per destination; a number above means the total · Select a pin or choose a destination</p></div>
  </section>
}
function PublicWorld({ staff, registry }: { staff:boolean; registry:boolean }) {
  const q=useOrderMapRegions(), markers=countryMarkers(q.isError ? [] : q.data?.data ?? [])
  return <WorldExperience markers={markers} precise={false} loading={q.isLoading} refreshing={q.isFetching} failed={q.isError} retry={()=>void q.refetch()} total={q.data?.meta?.total === undefined ? markers.reduce((n,m)=>n+m.count,0) : count(q.data.meta.total)} missing={count(q.data?.meta?.unknownCountryCount)}>
    {staff && <Link className="world-staff-link" to="/world?view=staff">Open private order locations ↗</Link>}{registry && <Link className="world-staff-link" to="/admin/piece-map">Open piece registry ↗</Link>}
  </WorldExperience>
}
function StaffWorld({ uid }: { uid:string }) {
  const q=useOrderMapPoints(uid), pages=q.isError ? [] : q.data?.pages ?? [], markers=preciseMarkers(pages.flatMap(p=>p.data))
  return <WorldExperience markers={markers} precise loading={q.isLoading} refreshing={q.isFetching} failed={q.isError} retry={()=>void q.refetch()} total={pages.reduce((n,p)=>n+count(p.meta?.scannedEligibleCount),0)} missing={pages.reduce((n,p)=>n+count(p.meta?.missingCoordinatesCount),0)}>
    {!q.isError&&q.hasNextPage&&<button className="world-staff-link" type="button" disabled={q.isFetching} onClick={()=>void q.fetchNextPage()}>{q.isFetchingNextPage?'Loading…':'Load more purchases'}</button>}
  </WorldExperience>
}
export default function WorldPage() {
  usePageTitle('World of Aradam')
  const {status,firebaseUser,me,isStaff,can}=useAuth(), uid=firebaseUser?.uid
  const staff=status==='signedIn'&&!!uid&&me?.uid===uid&&isStaff
  const precise=staff&&can('orders:read'), registry=staff&&can('authenticity:manage')
  // Private locations are opt-in and are never mounted for unauthorized users.
  const [params] = useSearchParams()
  const requested=params.get('view')==='staff'
  return requested&&precise&&uid ? <StaffWorld key={uid} uid={uid}/> : <PublicWorld staff={precise} registry={registry}/>
}
