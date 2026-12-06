import type { SkeletonVariant } from '../components/ui/Loading'

export function routeSkeleton(path: string): SkeletonVariant {
  path = path.replace(/\/+$/, '') || '/'
  if (path === '/') return 'hero'
  if (/^\/admin\/(?:pieces|collections)\/[^/]+/.test(path)) return 'form'
  if (path === '/admin' || path === '/admin/') return 'stats'
  if (path === '/admin/piece-map' || path === '/world') return 'map'
  if (path === '/admin/messages' || path === '/admin/custom-pieces' || path === '/admin/site') return 'form'
  if (path.startsWith('/admin/')) return 'rows'
  if (/^\/collections\/[^/]+/.test(path)) return 'collection'
  if (/^\/(pieces|closet)\/[^/]+/.test(path)) return 'detail'
  if (path === '/pieces' || path === '/collections') return 'cards'
  if (path === '/team') return 'portraits'
  if (path === '/museum') return 'exhibits'
  if (path.startsWith('/community')) return 'feed'
  if (path === '/closet') return 'rail'
  if (path === '/support') return 'chat'
  if (path.startsWith('/verify') || path.includes('complete')) return 'notice'
  if (/^\/(login|register|forgot-password|checkout|account)(?:\/|$)/.test(path) && !/\/(orders|consultations|inbox)$/.test(path)) return 'form'
  return 'rows'
}

