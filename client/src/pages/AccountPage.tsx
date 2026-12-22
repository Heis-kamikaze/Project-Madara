import { notify } from '../lib/toast'
import { IconNext, IconBox, IconCalendar, IconCloset, IconInbox, IconSignOut } from '../components/icons'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useUpdateProfile } from '../api/profile'
import { useAuth } from '../auth/useAuth'
import AddressForm from '../components/ui/AddressForm'
import ErrorMessage from '../components/ui/ErrorMessage'
import Field from '../components/ui/Field'
import Loading, { PendingLabel } from '../components/ui/Loading'
import ThemeToggle from '../components/ui/ThemeToggle'
import { usePageTitle } from '../hooks/usePageTitle'
import { toAddress, toDraft, type AddressDraft } from '../lib/address'
import type { AuthMe } from '../types/api'

function ProfileForm({ me }: { me: AuthMe }) {
  const { refresh } = useAuth()
  const update = useUpdateProfile()
  const [displayName, setDisplayName] = useState(me.profile?.displayName ?? '')
  const [phone, setPhone] = useState(me.profile?.phone ?? '')
  const [marketing, setMarketing] = useState(me.profile?.marketingOptIn ?? false)
  const [address, setAddress] = useState<AddressDraft>(() => toDraft(me.profile?.address))
  const [saved, setSaved] = useState(false)
  const [formError, setFormError] = useState('')

  async function onSubmit(e: FormEvent) {
    try {
      e.preventDefault()
      setSaved(false)
      setFormError('')
      const hasAddress = address.line1.trim() && address.city.trim() && address.state.trim() && address.country.trim()
      const partialAddress = [address.line1,address.line2,address.city,address.state,address.postalCode].some(v=>v.trim())
      if (partialAddress && !hasAddress) { setFormError('Complete the street, city, state and country before saving.'); return }
      await update.mutateAsync({
        displayName: displayName.trim() || undefined,
        phone: phone.trim() || null,
        marketingOptIn: marketing,
        address: hasAddress ? toAddress(address) : null,
      })
      try { await refresh() } catch { notify('error', 'Account saved, but could not refresh', 'Reload to see your latest details.'); return }
      setSaved(true)
    } catch {
      // The mutation cache reports the failure; keep the form intact.
      return
    }
  }

  return (
    <form onSubmit={onSubmit}>
      <div className="grid gap-[18px] sm:grid-cols-2">
        <Field label="Name">
          <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={80} autoComplete="name" />
        </Field>
        <Field label="Phone">
          <input value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} autoComplete="tel" inputMode="tel" />
        </Field>
      </div>
      <label className="text-[12px] text-ink-soft">
        <input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} />
        Send me news about new collections
      </label>
      <h2 data-anim="content" className="mt-2 font-serif text-[18px]">Delivery address</h2>
      <p className="-mt-3 text-[11.5px] text-ink-faint">Saved here to speed up checkout. Leave it blank to remove it.</p>
      <AddressForm value={address} onChange={next=>{setAddress(next);setSaved(false);setFormError('')}} required={!!(address.line1.trim() || address.line2.trim() || address.city.trim() || address.state.trim() || address.postalCode.trim())} />
      <button type="submit" disabled={update.isPending} className="btn self-start">
        {update.isPending ? <PendingLabel label="Saving…">Save changes</PendingLabel> : 'Save changes'}
      </button>
      {saved ? <p role="status">Saved.</p> : null}
      {formError && <p role="alert">{formError}</p>}
      <ErrorMessage error={update.error} />
    </form>
  )
}

const rowClass = 'flex items-center justify-between py-4 text-[14px] hover:text-gold'

export default function AccountPage() {
  usePageTitle('Account')
  const { me, signOut } = useAuth()
  if (!me) return <Loading variant="account" />

  return (
    <section className="pt-2 lg:mx-auto lg:max-w-2xl lg:pt-6">
      <div className="atelier-masthead"><p className="eyebrow">Membership</p><h1>My account</h1></div>
      <p className="font-serif text-[28px]">{me.profile?.displayName ?? me.email}</p>
      <p className="mt-0.5 text-[11.5px] text-ink-faint">{me.email}</p>

      <nav aria-label="Account" className="mt-6">
        <ul data-anim="content-list" className="divide-y divide-line border-y border-line">
          <li><Link to="/account/orders" className={rowClass}><span className="atelier-row-label"><IconBox /> My orders</span><IconNext /></Link></li>
          <li><Link to="/account/consultations" className={rowClass}><span className="atelier-row-label"><IconCalendar /> Private salon bookings</span><IconNext /></Link></li>
          <li><Link to="/closet" className={rowClass}><span className="atelier-row-label"><IconCloset /> My closet</span><IconNext /></Link></li>
          <li><Link to="/account/inbox" className={rowClass}><span className="atelier-row-label"><IconInbox /> Inbox</span><IconNext /></Link></li>
        </ul>
      </nav>

      <section aria-labelledby="appearance-heading" className="mt-10">
        <h2 data-anim="content" id="appearance-heading" className="mb-4 font-serif text-[24px]">Appearance</h2>
        <ThemeToggle />
      </section>

      <h2 data-anim="content" className="mb-4 mt-10 font-serif text-[24px]">Your details</h2>
      <ProfileForm me={me} />
      <button type="button" onClick={() => void signOut()} className="btn btn-outline btn-sm mt-8">
        <IconSignOut /> Sign out
      </button>
    </section>
  )
}