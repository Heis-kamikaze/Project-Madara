import { LayoutDashboard, Layers, Shirt, Package, CalendarDays, Scissors, MapPin, QrCode, Mail, MessagesSquare, Frame, UsersRound, Network, PanelTop, ShieldCheck, ClipboardList, type LucideIcon } from 'lucide-react'
import { NavLink, Outlet, useLocation, useNavigate, useNavigation } from 'react-router-dom'
import { useAuth } from '../../auth/useAuth'
import type { Permission } from '../../types/api'
import RouteLoading from './RouteLoading'

const LINKS: { to: string; label: string; permission: Permission | null; end?: boolean; icon: LucideIcon }[] = [
  { to: '/admin', label: 'Overview', permission: null, end: true, icon: LayoutDashboard },
  { to: '/admin/collections', label: 'Collections', permission: 'collections:write', icon: Layers },
  { to: '/admin/pieces', label: 'Pieces', permission: 'products:write', icon: Shirt },
  { to: '/admin/orders', label: 'Orders', permission: 'orders:read', icon: Package },
  { to: '/admin/consultations', label: 'Consultations', permission: 'consultations:read', icon: CalendarDays },
  { to: '/admin/custom-pieces', label: 'Custom pieces', permission: 'closet:manage', icon: Scissors },
  { to: '/admin/piece-map', label: 'Piece map', permission: 'authenticity:manage', icon: MapPin },
  { to: '/admin/authenticity', label: 'QR codes', permission: 'authenticity:manage', icon: QrCode },
  { to: '/admin/messages', label: 'Message a customer', permission: 'inbox:send', icon: Mail },
  { to: '/admin/support', label: 'Support chats', permission: 'support:read', icon: MessagesSquare },
  { to: '/admin/museum', label: 'Museum', permission: 'museum:write', icon: Frame },
  { to: '/admin/community', label: 'Community', permission: 'community:write', icon: UsersRound },
  { to: '/admin/team', label: 'Team', permission: 'team:write', icon: Network },
  { to: '/admin/site', label: 'Landing page', permission: 'site:write', icon: PanelTop },
  { to: '/admin/users', label: 'People & roles', permission: 'users:read', icon: ShieldCheck },
  { to: '/admin/audit', label: 'Audit log', permission: 'audit:read', icon: ClipboardList },
]

const GROUPS = [
  { label: 'Workspace', paths: ['/admin'] },
  { label: 'Catalogue & atelier', paths: ['/admin/collections','/admin/pieces','/admin/orders','/admin/consultations','/admin/custom-pieces','/admin/piece-map','/admin/authenticity'] },
  { label: 'Client services', paths: ['/admin/messages','/admin/support'] },
  { label: 'Editorial', paths: ['/admin/museum','/admin/community','/admin/team','/admin/site'] },
  { label: 'Administration', paths: ['/admin/users','/admin/audit'] },
]

/** Keep permission-aware navigation visible and stable across staff routes. */
export default function AdminLayout() {
  const { can, me } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const navigation = useNavigation()
  const destination = navigation.location?.pathname
  const pending = navigation.state === 'loading' && destination !== pathname && destination && (destination === '/admin' || destination.startsWith('/admin/')) ? destination : undefined
  const shownPath = pending ?? pathname
  const links = LINKS.filter(l => l.permission === null || can(l.permission))
  const active = links.find(l => l.to === shownPath || (!l.end && shownPath.startsWith(`${l.to}/`))) ?? links[0]
  const groups = GROUPS.map(g => ({...g, links: links.filter(l => g.paths.includes(l.to))})).filter(g => g.links.length)
  return <div className="atelier-admin admin-v6">
    <aside className="admin-sidebar">
      <div className="admin-sidebar-brand"><p className="eyebrow">Aradam / Atelier</p><p className="admin-sidebar-title">Staff workspace</p><span className="admin-role">{me?.role?.replaceAll('_',' ') ?? 'Staff'}</span></div>
      <nav aria-label="Staff tools" className="admin-desktop-nav">{groups.map(group => <div key={group.label} className="admin-nav-group"><p>{group.label}</p><ul>{group.links.map(l => <li key={l.to}><NavLink to={l.to} end={l.end} className="atelier-admin-nav"><l.icon size={17} strokeWidth={1.6} aria-hidden="true"/><span>{l.label}</span></NavLink></li>)}</ul></div>)}</nav>
      <div className="admin-mobile-nav"><label htmlFor="staff-section">Staff tools</label><select id="staff-section" value={active.to} onChange={e=>navigate(e.target.value)}>{groups.map(g=><optgroup key={g.label} label={g.label}>{g.links.map(l=><option key={l.to} value={l.to}>{l.label}</option>)}</optgroup>)}</select></div>
    </aside>
    <section className="admin-workspace min-w-0" aria-label={active.label}><div className="admin-breadcrumb"><span>Staff workspace</span><span aria-hidden="true">/</span><span>{active.label}</span></div>{pending && <RouteLoading pathname={pending} embedded />}<div className={pending ? "hidden" : "contents"}><Outlet /></div></section>
  </div>
}
