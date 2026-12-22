import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/useAuth'
import { IconClose, IconMenu } from '../icons'
import SwanMark from '../ui/SwanMark'

const links = [['Collections','/collections'],['Pieces','/pieces'],['Collaborations','/collaborations'],['World','/world'],['Community','/community'],['Museum','/museum'],['About the house','/about'],['The team','/team']]
const EXIT_MS = 280

export default function HouseMenu() {
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const timer = useRef<number | undefined>(undefined)
  const closing = useRef(false)
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { status, isStaff } = useAuth()

  function finish() {
    window.clearTimeout(timer.current)
    closing.current = false
    const node = dialog.current
    if (node?.open) node.close()
    if (node) delete node.dataset.closing
    setOpen(false)
  }
  function close(to?: string) {
    const node = dialog.current
    if (!node?.open || closing.current) return
    closing.current = true
    node.dataset.closing = 'true'
    const complete = () => { finish(); if (to) navigate(to) }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) complete()
    else timer.current = window.setTimeout(complete, EXIT_MS)
  }
  function follow(event: MouseEvent<HTMLAnchorElement>, to: string) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    close(to)
  }
  useEffect(() => {
    const node = dialog.current
    const media = window.matchMedia('(min-width: 64rem)')
    const onResize = () => { if (media.matches && node?.open) { window.clearTimeout(timer.current); closing.current = false; node.close(); delete node.dataset.closing } }
    media.addEventListener('change', onResize)
    return () => { window.clearTimeout(timer.current); media.removeEventListener('change', onResize); if (node?.open) node.close() }
  }, [])
  // Release the lock on closing, route changes or component unmount.
  useEffect(() => {
    if (!open) return
    const root = document.documentElement
    const prior = root.style.overflow
    root.style.overflow = 'hidden'
    return () => { root.style.overflow = prior }
  }, [open])
  useEffect(() => {
    const node = dialog.current
    if (node?.open) { window.clearTimeout(timer.current); closing.current = false; node.close(); delete node.dataset.closing }
  }, [pathname])
  const account = status === 'signedIn' ? '/account' : '/login'
  return <>
    <button ref={trigger} type="button" className="house-menu-trigger" aria-label="Open menu" aria-haspopup="dialog" aria-expanded={open} onClick={() => { if (!dialog.current?.open) { dialog.current?.showModal(); setOpen(true) } }}><IconMenu/><span>Menu</span></button>
    <dialog ref={dialog} className="house-menu house-menu-v6" aria-label="Main navigation" onCancel={e => { e.preventDefault(); close() }} onClose={() => { setOpen(false); trigger.current?.focus({preventScroll:true}) }}>
      <div className="house-menu-head"><Link to="/" onClick={e => follow(e,'/')} className="house-menu-brand"><SwanMark className="size-8"/><span className="atelier-wordmark">ARADAM</span></Link><button type="button" className="house-menu-close" aria-label="Close menu" autoFocus onClick={() => close()}><IconClose/></button></div>
      <div className="house-menu-body">
        <p className="house-menu-kicker">Explore the house</p>
        <nav aria-label="Explore the house" className="house-menu-primary">{links.map(([label,to],i) => <Link key={to} to={to} onClick={e => follow(e,to)} aria-current={pathname === to || pathname.startsWith(`${to}/`) ? 'page' : undefined}><span className="house-menu-index">{String(i+1).padStart(2,'0')}</span><span className="house-menu-label">{label}</span><span className="house-menu-arrow" aria-hidden="true">↗</span></Link>)}</nav>
        <p className="house-menu-kicker">Your membership</p>
        <nav aria-label="Your account" className="house-menu-secondary"><Link to={account} onClick={e=>follow(e,account)}>{status === 'signedIn' ? 'My account' : 'Sign in'}<span aria-hidden="true">↗</span></Link>{status === 'signedIn' && <Link to="/closet" onClick={e=>follow(e,'/closet')}>My closet<span aria-hidden="true">↗</span></Link>}{isStaff && <Link to="/admin" onClick={e=>follow(e,'/admin')}>Staff tools<span aria-hidden="true">↗</span></Link>}<Link to="/support" onClick={e=>follow(e,'/support')}>Client services<span aria-hidden="true">↗</span></Link></nav>
      </div><div className="house-menu-foot">The house of Aradam</div>
    </dialog>
  </>
}
