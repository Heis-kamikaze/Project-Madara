import { useSyncExternalStore } from 'react'
import { Check, CircleAlert, Info, X } from 'lucide-react'
import { dismissToast, getToasts, subscribeToasts } from '../../lib/toast'

export default function ToastViewport() {
  const items = useSyncExternalStore(subscribeToasts, getToasts)
  return (
    <section aria-label="Notifications" className="aradam-toasts">
      <div role="status" aria-live="polite" className="sr-only">{items.filter((item) => item.kind !== 'error').map((item) => `${item.title} ${item.detail ?? ''}`).join('. ')}</div>
      <div role="alert" aria-live="assertive" className="sr-only">{items.filter((item) => item.kind === 'error').map((item) => `${item.title} ${item.detail ?? ''}`).join('. ')}</div>
      {items.map((item) => {
        const Symbol = item.kind === 'success' ? Check : item.kind === 'error' ? CircleAlert : Info
        return <div key={item.id} className="aradam-toast" data-kind={item.kind}>
          <Symbol aria-hidden="true" size={19} strokeWidth={1.5} className="aradam-toast-symbol" />
          <div className="min-w-0 flex-1"><p className="aradam-toast-label">Atelier · {item.kind === 'error' ? 'Attention' : item.kind === 'success' ? 'Complete' : 'Notice'}</p><p className="aradam-toast-title">{item.title}</p>{item.detail ? <p className="aradam-toast-detail">{item.detail}</p> : null}</div>
          <button type="button" className="aradam-toast-close" aria-label={`Dismiss ${item.title}`} onClick={() => dismissToast(item.id)}><X size={17} strokeWidth={1.5} aria-hidden="true" /></button>
        </div>
      })}
    </section>
  )
}
