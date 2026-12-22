import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { IconLocate, IconPin } from '../icons'
import { reverseLocation, type LocatedAddress } from '../../api/location'
import { errorMessage } from '../../lib/api'
import type { AddressDraft } from '../../lib/address'
import Field from './Field'

interface Props {
  value: AddressDraft
  onChange: (next: AddressDraft) => void
  required?: boolean
}

export default function AddressForm({ value, onChange, required = true }: Props) {
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const [suggestion, setSuggestion] = useState<LocatedAddress | null>(null)
  const current = useRef(value), operation = useRef<AbortController | null>(null)
  useEffect(() => { current.current = value }, [value])
  useEffect(() => () => { operation.current?.abort(); operation.current = null }, [])
  const set = (key: keyof AddressDraft) => (e: ChangeEvent<HTMLInputElement>) => {
    const next = { ...current.current, [key]: e.target.value }; current.current = next; onChange(next)
    setSuggestion(null); setStatus(null)
    if (operation.current) { operation.current.abort(); operation.current = null; setBusy(false) }
  }
  async function locate() {
    if (operation.current) return
    if (!window.isSecureContext || !navigator.geolocation) { setStatus({ text: 'Location is unavailable on this device or insecure connection. Enter your address manually.', error: true }); return }
    setSuggestion(null)
    const controller = new AbortController(); operation.current = controller
    setBusy(true); setStatus({ text: 'Requesting your location…' })
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: false, timeout: 15000, maximumAge: 30000 }))
      if (controller.signal.aborted) return
      setStatus({ text: 'Looking up a nearby delivery address…' })
      const result = await reverseLocation(position.coords.latitude, position.coords.longitude, controller.signal)
      if (controller.signal.aborted) return
      setSuggestion(result)
      setStatus({ text: 'A nearby address was found. Confirm it below, or keep your current address.' })
    } catch (err) {
      if (controller.signal.aborted) return
      const code = typeof err === 'object' && err !== null && 'code' in err ? err.code : undefined
      setStatus({ error: true, text: code === 1 ? 'Location permission was denied. You can enter the address manually.' : code === 2 || code === 3 ? 'Could not determine your location. Try again or enter the address manually.' : errorMessage(err) })
    } finally { if (operation.current === controller) { operation.current = null; setBusy(false) } }
  }
  function applySuggestion() {
    if (!suggestion) return
    const existing = current.current
    const sameStreet = ['line1','city','state','country'].every(key => existing[key as keyof AddressDraft].trim().toLowerCase() === suggestion[key as keyof LocatedAddress].trim().toLowerCase())
    const next = { ...existing, ...suggestion, line2: sameStreet ? existing.line2 : '' }
    current.current = next; onChange(next); setSuggestion(null)
    setStatus({ text: 'Address updated in the form. Review the unit and postal code, then save or continue checkout.' })
  }
  return (
    <div className="grid grid-cols-1 gap-[18px] sm:grid-cols-2">
      <div className="atelier-location sm:col-span-2">
        <div className="atelier-location-copy"><strong className="inline-flex items-center gap-2"><IconPin /> Delivery location</strong><p>Find a nearby delivery address, or enter it manually below. We send your coordinates to our geocoding provider only if you request a lookup.</p></div>
        <button type="button" className="btn btn-outline" disabled={busy} onClick={() => void locate()}><IconLocate /> {busy ? 'Locating…' : 'Use current location'}</button>
        {busy && <button type="button" className="btn btn-outline" onClick={() => {operation.current?.abort(); operation.current=null; setBusy(false); setStatus({text:'Location lookup cancelled. Enter your address manually.'})}}>Cancel</button>}
        {suggestion && <div className="location-suggestion"><p><strong>Suggested address</strong><br/>{[suggestion.line1,suggestion.city,suggestion.state,suggestion.postalCode,suggestion.country].filter(Boolean).join(', ')}</p><div><button type="button" className="btn" onClick={applySuggestion}>Use this address</button><button type="button" className="btn btn-outline" onClick={() => {setSuggestion(null);setStatus(null)}}>Keep current address</button></div></div>}
        {status && <p className="atelier-location-status" role={status.error ? 'alert' : 'status'}>{status.text}</p>}
      </div>
      <Field label="Full name">
        <input value={value.fullName} onChange={set('fullName')} autoComplete="name" />
      </Field>
      <Field label="Phone">
        <input value={value.phone} onChange={set('phone')} autoComplete="tel" inputMode="tel" />
      </Field>
      <div className="sm:col-span-2">
        <Field label="Address line 1">
          <input value={value.line1} onChange={set('line1')} autoComplete="address-line1" required={required} />
        </Field>
      </div>
      <div className="sm:col-span-2">
        <Field label="Address line 2">
          <input value={value.line2} onChange={set('line2')} autoComplete="address-line2" />
        </Field>
      </div>
      <Field label="City">
        <input value={value.city} onChange={set('city')} autoComplete="address-level2" required={required} />
      </Field>
      <Field label="State">
        <input value={value.state} onChange={set('state')} autoComplete="address-level1" required={required} />
      </Field>
      <Field label="Country">
        <input value={value.country} onChange={set('country')} autoComplete="country-name" required={required} />
      </Field>
      <Field label="Postal code">
        <input value={value.postalCode} onChange={set('postalCode')} autoComplete="postal-code" />
      </Field>
    </div>
  )
}
