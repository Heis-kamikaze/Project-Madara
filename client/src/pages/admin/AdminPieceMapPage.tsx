import { useAuth } from '../../auth/useAuth'
import PieceRegistry from '../../components/map/PieceRegistry'
import { usePageTitle } from '../../hooks/usePageTitle'
import { usePageMotion } from '../../lib/usePageMotion'

export default function AdminPieceMapPage() {
  usePageTitle('Piece map · Admin')
  const { status, firebaseUser, me, isStaff, can } = useAuth()
  const root = usePageMotion()
  const uid = firebaseUser?.uid
  return <section ref={root} className="space-y-5"><div data-anim="reveal"><p className="eyebrow">Atelier registry</p><h1 className="mt-2 text-2xl">Piece map</h1></div>{status === 'signedIn' && uid && me?.uid === uid && isStaff && can('authenticity:manage') ? <PieceRegistry uid={uid} key={uid} /> : <p>Authorized staff only.</p>}</section>
}
