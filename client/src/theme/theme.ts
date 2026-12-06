/** Application-wide, device-local appearance preference. No account/API writes. */
export type Theme = 'light' | 'dark'

const STORAGE_KEY = 'aradam.theme'
const CHANGE_EVENT = 'aradam:theme-change'
const SYSTEM_QUERY = '(prefers-color-scheme: dark)'
let preference: Theme | null = null

function readPreference(): Theme | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value === 'dark' || value === 'light' ? value : null
  } catch {
    return null
  }
}

function systemTheme(): Theme {
  return window.matchMedia(SYSTEM_QUERY).matches ? 'dark' : 'light'
}

function applyTheme(theme: Theme) {
  if (document.documentElement.dataset.theme === theme) return
  document.documentElement.dataset.theme = theme
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

export function getTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

export function setTheme(theme: Theme) {
  preference = theme
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // The switch remains usable if browser storage is blocked or full.
  }
  applyTheme(theme)
}

/** Subscribe with React's useSyncExternalStore; also works for cross-tab changes. */
export function subscribeTheme(listener: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, listener)
  return () => window.removeEventListener(CHANGE_EVENT, listener)
}

/** Start once at the app entry point, independently of the current route or auth state. */
export function initializeTheme(): () => void {
  const media = window.matchMedia(SYSTEM_QUERY)
  preference = readPreference()
  applyTheme(preference ?? systemTheme())
  const onSystem = () => {
    if (preference === null) applyTheme(systemTheme())
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return
    // Ignore sessionStorage changes; reading localStorage here also handles clear().
    try {
      if (event.storageArea !== localStorage) return
    } catch {
      return
    }
    preference = readPreference()
    applyTheme(preference ?? systemTheme())
  }
  media.addEventListener('change', onSystem)
  window.addEventListener('storage', onStorage)
  return () => {
    media.removeEventListener('change', onSystem)
    window.removeEventListener('storage', onStorage)
  }
}
