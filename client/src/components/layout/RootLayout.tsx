import { useTextMotion } from '../../lib/useTextMotion'
import RouteLoading from './RouteLoading'
import { Link, Outlet, ScrollRestoration, useLocation, useNavigation } from 'react-router-dom'
import { useAuth } from '../../auth/useAuth'
import HelpOverlay from '../support/HelpOverlay'
import Topbar from './Topbar'

// const {status, isStaff} = useAuth()

export default function RootLayout() {
  const { bootError } = useAuth()
  const navigation = useNavigation()
  const location = useLocation()
  const shell = useTextMotion<HTMLDivElement>()
  const pendingPath = navigation.state === 'loading' && navigation.location?.pathname !== location.pathname ? navigation.location?.pathname : undefined
  const world = (pendingPath ?? location.pathname) === "/world"
  const isAdmin = (path: string) => path === "/admin" || path.startsWith("/admin/")
  const adminSectionPending = !!pendingPath && isAdmin(location.pathname) && isAdmin(pendingPath)
  const rootPending = adminSectionPending ? undefined : pendingPath
  return (
    <div ref={shell} className="atelier-shell flex min-h-dvh flex-col" data-area={location.pathname === "/admin" || location.pathname.startsWith("/admin/") ? "staff" : "house"}>
      <Topbar />
      {bootError ? (
        <p role="alert" className="mx-auto w-full max-w-[1280px] px-[18px] py-2 lg:px-10">
          You are signed in, but we could not reach the server: {bootError} Please reload the page to try again.
        </p>
      ) : null}
      {/* <main className="mx-auto w-full max-w-[1280px] flex-1 pb-20"> */}
      <main className={world ? "atelier-main world-main flex-1 w-full" : "atelier-main mx-auto w-full max-w-[1280px] flex-1 px-[18px] pb-20 lg:px-10"}>
        {rootPending ? <RouteLoading pathname={rootPending} /> : null}
        <div className={rootPending ? 'hidden' : 'contents'}><Outlet /></div>
      </main>
      {!world && <footer className="atelier-footer border-t border-line px-[18px] py-8 text-[11px] text-ink-soft lg:px-10 lg:py-10">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3">
          <div><Link to="/" className="atelier-wordmark">ARADAM</Link><p className="mt-2">© {new Date().getFullYear()} Aradam</p></div>
          <nav aria-label="Footer" className="flex gap-5">
            <Link to="/about" className="hover:text-gold">About</Link>
            <Link to="/team" className="hover:text-gold">Team</Link>
            <Link to="/museum" className="hover:text-gold">Museum</Link>
            {/* {isStaff && <Link to="/admin" className="hover:text-gold lg:hidden">Admin</Link>} */}
            
          </nav>
        </div>
      </footer>}
      <HelpOverlay />
      <ScrollRestoration />
    </div>
  )
}
