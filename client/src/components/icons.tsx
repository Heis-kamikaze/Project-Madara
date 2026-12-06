import type { SVGProps } from 'react'
import { Menu, Search, ChevronLeft, X, ShoppingBag, Mail, UserRound, Package, ArrowRight, ArrowLeft, ArrowUp, ArrowDown, Send, Lock, Plus, Minus, RefreshCw, Link2, ChevronRight, type LucideIcon } from 'lucide-react'

type IconProps = SVGProps<SVGSVGElement>
// One quiet, consistent line weight and size. Preserve existing call sites and labels.
const icon = (Symbol: LucideIcon) => function AtelierIcon(props: IconProps) {
  return <Symbol size={15} strokeWidth={1.5} aria-hidden="true" className="size-[15px]" {...props} />
}
export const IconMenu = icon(Menu)
export const IconSearch = icon(Search)
export const IconBack = icon(ChevronLeft)
export const IconClose = icon(X)
export const IconBag = icon(ShoppingBag)
export const IconMail = icon(Mail)
export const IconUser = icon(UserRound)
export const IconBox = icon(Package)
export const IconArrow = icon(ArrowRight)
export const IconSend = icon(Send)
export const IconLock = icon(Lock)
export const IconLeft = icon(ArrowLeft)
export const IconUp = icon(ArrowUp)
export const IconDown = icon(ArrowDown)
export const IconPlus = icon(Plus)
export const IconMinus = icon(Minus)
export const IconRefresh = icon(RefreshCw)
export const IconLink = icon(Link2)
export const IconNext = icon(ChevronRight)
