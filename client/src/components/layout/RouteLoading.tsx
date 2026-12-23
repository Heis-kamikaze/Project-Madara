import Loading, { SkeletonBlock } from '../ui/Loading'
import { routeSkeleton } from '../../lib/routeSkeleton'
import { hasSeenIntroToday } from '../../lib/dailyIntro'

export default function RouteLoading({ pathname, embedded = false }: { pathname: string; embedded?: boolean }) {
  pathname = pathname.replace(/\/+$/, '') || '/'
  const variant = pathname === '/' && !hasSeenIntroToday() ? 'intro' : routeSkeleton(pathname)
  const catalogue = ['cards', 'collection-cards', 'portraits', 'exhibits', 'feed'].includes(variant)
  const memberList = ['inbox', 'order-list', 'consultation-list'].includes(variant)
  const staff = pathname === "/admin" || pathname.startsWith("/admin/")
  const labels = pathname === '/admin/pieces' ? ['Piece','Collection','Price','Stock','Status','Actions'] : pathname === '/admin/users' ? ['Name','Email','Joined','Id','Role'] : pathname === '/admin/audit' ? ['When','Who','Action','On'] : ['Title','Status','Window','Actions']
  const columns = labels.length
  const content = <div className={`route-loading-frame${catalogue ? ' atelier-catalog pt-2 lg:pt-6' : memberList ? ' pt-2 lg:mx-auto lg:max-w-2xl lg:pt-6' : ''}`} data-route-loading={variant}>
    {(catalogue || memberList) && <div className="atelier-masthead space-y-3" aria-hidden="true"><SkeletonBlock className="h-3 w-24"/><SkeletonBlock className="h-10 w-48 max-w-full"/></div>}
    {(variant === 'cards' || variant === 'collection-cards') && <><div className="atelier-catalog-toolbar flex flex-wrap items-center justify-between gap-3" aria-hidden="true"><div className="flex gap-2">{variant === 'collection-cards' ? <><SkeletonBlock className="h-9 w-20"/><SkeletonBlock className="h-9 w-20"/></> : <SkeletonBlock className="h-3 w-28"/>}</div><SkeletonBlock className="h-9 w-32"/></div><SkeletonBlock className="mt-3 h-4 w-28"/></>}
    {variant === 'feed' && <div className="flex gap-2 overflow-hidden" aria-hidden="true">{Array.from({length:4},(_,i)=><SkeletonBlock key={i} className="h-9 w-20 flex-none"/>)}</div>}
    {variant === 'inbox' && <div className="flex justify-between gap-3"><SkeletonBlock className="h-3 w-32"/><SkeletonBlock className="h-9 w-24"/></div>}
    {variant === 'consultation-list' && <SkeletonBlock className="h-9 w-40"/>}
    {staff && ['/admin/collections','/admin/pieces'].includes(pathname) && <SkeletonBlock className="mb-4 h-11 w-40"/>}
    {staff && ['/admin/orders','/admin/consultations','/admin/support','/admin/pieces','/admin/users'].includes(pathname) && <div className="mb-4 space-y-2" aria-hidden="true"><SkeletonBlock className="h-3 w-20"/><SkeletonBlock className="h-11 w-full max-w-[320px]"/></div>}
    <Loading variant={variant} columns={columns} labels={labels} count={variant==='stats'?8:variant==='auth-form'?(pathname==='/register'?3:pathname==='/forgot-password'?1:2):undefined} className={variant==='cards'?'mt-4':variant==='collection-cards'?'mt-5':''} label="Loading page" />
  </div>
  if (staff && embedded) return <div className="admin-section-loading"><SkeletonBlock className="my-5 h-10 w-48 max-w-full"/>{content}</div>
  return staff ? <div className="atelier-admin admin-v6"><aside className="admin-sidebar" aria-hidden="true"><div className="admin-sidebar-brand space-y-3"><SkeletonBlock className="h-3 w-28"/><SkeletonBlock className="h-6 w-40"/><SkeletonBlock className="h-6 w-16"/></div><div className="admin-desktop-nav space-y-3">{Array.from({length:12},(_,i)=><SkeletonBlock key={i} className="h-9 w-full"/>)}</div><div className="admin-mobile-nav"><SkeletonBlock className="h-3 w-20"/><SkeletonBlock className="h-11 w-full"/></div></aside><section className="admin-workspace"><SkeletonBlock className="h-3 w-40"/><SkeletonBlock className="my-5 h-10 w-48 max-w-full"/>{content}</section></div> : content
}
