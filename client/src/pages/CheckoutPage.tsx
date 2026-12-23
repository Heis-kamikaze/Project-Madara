import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useCreateOrder } from '../api/orders'
import { useAuth } from '../auth/useAuth'
import { useCart } from '../cart/useCart'
import AddressForm from '../components/ui/AddressForm'
import Field from '../components/ui/Field'
import HelpLink from '../components/ui/HelpLink'
import Loading, { PendingLabel } from '../components/ui/Loading'
import { usePageTitle } from '../hooks/usePageTitle'
import { toAddress, toDraft, type AddressDraft } from '../lib/address'
import { api, ApiError, errorMessage } from '../lib/api'
import { formatNaira } from '../lib/format'
import type { Address, Product } from '../types/api'

function CheckoutForm({ initialAddress }: { initialAddress: Address | null | undefined }) {
  const { items, subtotalNgn, clear, replace } = useCart()
  const createOrder = useCreateOrder()
  const [address, setAddress] = useState<AddressDraft>(() => toDraft(initialAddress))
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const navigate = useNavigate()
  const submitting = useRef(false)
  const attempt = useRef<{ payload: string; id: string } | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (submitting.current) return
    submitting.current = true
    setBusy(true)
    setError(null)
    try {
      const body = {
        items: items.map((i) => ({ productId: i.productId, quantity: i.quantity, expectedUnitPriceNgn: i.priceNgn, ...(i.size ? { size: i.size } : {}) })),
        shippingAddress: toAddress(address),
        notes: notes.trim() || undefined,
      }
      const payload = JSON.stringify(body)
      if (attempt.current?.payload !== payload) attempt.current = { payload, id: crypto.randomUUID() }
      const res = await createOrder.mutateAsync({ ...body, requestId: attempt.current.id })
      clear()
      navigate('/account/orders', { replace: true, state: { createdOrderId: res.data.id } })
    } catch (err) {
      setError(err)
      submitting.current = false
      setBusy(false)
    }
  }

  async function refreshBag() {
    if (submitting.current) return
    submitting.current = true; setBusy(true)
    try {
      const unique = [...new Set(items.map(i => i.productId))]
      const latest = new Map(await Promise.all(unique.map(async id => [id, (await api.get<Product>(`/products/${encodeURIComponent(id)}`, { publicOnly: true })).data] as const)))
      replace(items.map(i => { const p = latest.get(i.productId)!; return { ...i, priceNgn: p.priceNgn, title: p.title, imageUrl: p.imageUrls[0] ?? null } }))
      setError(null)
    } catch (err) { setError(err) }
    finally { submitting.current = false; setBusy(false) }
  }

  const showHelp = error instanceof ApiError && error.code === 'COLLECTION_ARCHIVED'

  return (
    <section className="pt-2 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-x-14 lg:gap-y-0 lg:pt-6">
      <div className="atelier-masthead lg:col-span-2"><p className="eyebrow">Your selection</p><h1>Checkout</h1></div>
      <form onSubmit={onSubmit}>
        <h2 data-anim="content" className="font-serif text-[20px]">Delivery address</h2>
        <AddressForm value={address} onChange={setAddress} />
        <Field label="Notes for the team (optional)">
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} rows={3} />
        </Field>
        <button type="submit" disabled={busy} className="btn btn-block">
          {busy ? <PendingLabel label="Placing your order…">Place order</PendingLabel> : 'Place order'}
        </button>
        {error ? <div role="alert"><p>{errorMessage(error)}</p><button type="button" disabled={busy} onClick={() => void refreshBag()} className="btn btn-outline btn-sm">Refresh bag prices</button> <Link to="/cart" className="underline">Edit bag</Link></div> : null}
        {showHelp ? <div><HelpLink /></div> : null}
        <p className="mt-2 text-[11px] text-ink-soft">Pay promptly from your saved order in My orders. Unpaid reservations can expire.</p>
      </form>

      <aside aria-label="Order summary" className="card mt-8 h-fit p-4 lg:mt-0">
        <p className="eyebrow mb-3">Your bag</p>
        <ul data-anim="content-list" className="divide-y divide-line">
          {items.map((i) => (
            <li key={`${i.productId}:${i.size ?? ''}`} className="flex justify-between gap-3 py-2 text-[12px]">
              <span>
                {i.title}
                {i.size ? ` (${i.size})` : ''} × {i.quantity}
              </span>
              <span className="price flex-none">{formatNaira(i.priceNgn * i.quantity)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 flex justify-between border-t border-line pt-3 text-[12px]">
          <span className="text-ink-soft">Subtotal</span>
          <span className="price text-[15px]">{formatNaira(subtotalNgn)}</span>
        </p>
        <p className="mt-1 text-[10.5px] text-ink-faint">Shipping is added when the order is placed.</p>
      </aside>
    </section>
  )
}

export default function CheckoutPage() {
  usePageTitle('Checkout')
  const { items } = useCart()
  const { me } = useAuth()

  if (items.length === 0) {
    return (
      <section className="pt-6 text-center">
        <div className="atelier-masthead"><p className="eyebrow">Your selection</p><h1>Checkout</h1></div>
        <p data-anim="content" className="font-serif text-[17px] italic text-ink-soft">Your bag is empty.</p>
        <Link to="/pieces" className="btn btn-outline btn-sm mt-5">
          Browse singles
        </Link>
      </section>
    )
  }
  if (!me) return <Loading variant="checkout" />
  return <CheckoutForm initialAddress={me.profile?.address} />
}
