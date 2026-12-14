import { notify } from '../../lib/toast'
import { useSyncExternalStore } from 'react'
import { getTheme, setTheme, subscribeTheme } from '../../theme/theme'

/** A keyboard-accessible switch; the root HTML theme updates immediately. */
export default function ThemeToggle() {
  const dark = useSyncExternalStore(subscribeTheme, getTheme) === 'dark'

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-labelledby="appearance-dark-mode"
      aria-describedby="appearance-description"
      onClick={() => { setTheme(dark ? 'light' : 'dark'); notify('info', dark ? 'Light mode enabled' : 'Dark mode enabled') }}
      className="flex w-full items-center justify-between gap-4 rounded-[10px] border border-line bg-card px-4 py-3.5 text-left hover:border-gold"
    >
      <span className="min-w-0">
        <span id="appearance-dark-mode" className="block text-[13px] font-medium">Dark mode</span>
        <span id="appearance-description" className="mt-1 block text-[11.5px] text-ink-soft">Applies across Aradam on this device.</span>
      </span>
      <span aria-hidden="true" className="flex flex-none items-center gap-2">
        <span className="text-[11px] text-ink-soft">{dark ? 'On' : 'Off'}</span>
        <span className={`relative h-6 w-11 rounded-full border transition-colors motion-reduce:transition-none ${dark ? 'border-gold bg-gold' : 'border-line bg-bg-alt'}`}>
          <span className={`absolute left-[3px] top-[3px] size-4 rounded-full transition-transform motion-reduce:transition-none ${dark ? 'translate-x-5 bg-espresso' : 'translate-x-0 bg-ink'}`} />
        </span>
      </span>
    </button>
  )
}
