import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { IconLocate, IconPin } from '../icons'
import { reverseLocation } from '../../api/location'
import { errorMessage } from '../../lib/api'
import { atelierConfirm } from '../../lib/atelierConfirm'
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
  const current = useRef(value), operation = useRef<AbortController | null>(null)
  useEffect(() => { current.current = value }, [value])
  useEffect(() => () => { operation.current?.abort(); operation.current = null }, [])
  const set = (key: keyof AddressDraft) => (e: ChangeEvent<HTMLInputElement>) => {
    const next = { ...current.current, [key]: e.target.value }; current.current = next; onChange(next)
    if (operation.current) { operation.current.abort(); operation.current = null; setBusy(false); setStatus(null) }
  }
  async function locate() {
    if (operation.current) return
    if (!window.isSecureContext || !navigator.geolocation) { setStatus({ text: 'Location is unavailable on this device or insecure connection. Enter your address manually.', error: true }); return }
    if ((current.current.line1 || current.current.city) && !await atelierConfirm('Replace the existing delivery address, including its unit or suite, with a nearby address?')) return
    if (operation.current) return
    const controller = new AbortController(); operation.current = controller
    setBusy(true); setStatus({ text: 'Requesting your location…' })
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }))
      if (controller.signal.aborted) return
      setStatus({ text: 'Looking up a nearby delivery address…' })
      const result = await reverseLocation(position.coords.latitude, position.coords.longitude, controller.signal)
      if (controller.signal.aborted) return
      // Unit/suite data belongs to the previous address; never carry it to a new street.
      const next = { ...current.current, ...result, line2: '' }; current.current = next; onChange(next)
      setStatus({ text: 'Nearby address filled in. Review the street, unit and postal code before saving.' })
    } catch (err) {
      if (controller.signal.aborted) return
      const code = typeof err === 'object' && err !== null && 'code' in err ? err.code : undefined
      setStatus({ error: true, text: code === 1 ? 'Location permission was denied. You can enter the address manually.' : code === 2 || code === 3 ? 'Could not determine your location. Try again or enter the address manually.' : errorMessage(err) })
    } finally { if (operation.current === controller) { operation.current = null; setBusy(false) } }
  }
  return (
    <div className="grid grid-cols-1 gap-[18px] sm:grid-cols-2">
      <div className="atelier-location sm:col-span-2">
        <div className="atelier-location-copy"><strong className="inline-flex items-center gap-2"><IconPin /> Delivery location</strong><p>Use your device location to suggest an address. Your coordinates are sent to our geocoding provider only when you request it. Review the result before saving.</p></div>
        <button type="button" className="btn btn-outline" disabled={busy} onClick={() => void locate()}><IconLocate /> {busy ? 'Locating…' : 'Use current location'}</button>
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
