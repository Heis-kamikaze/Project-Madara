/** Browser-local calendar day, rather than a rolling 24-hour window or UTC date. */
export const INTRO_DAY_KEY = 'aradam:landing-intro-day'
let lastShownDay: string | undefined

export function localDay(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function hasSeenIntroToday(date = new Date()): boolean {
  const today = localDay(date)
  if (lastShownDay === today) return true
  try {
    return window.localStorage.getItem(INTRO_DAY_KEY) === today
  } catch {
    return false
  }
}

/** Record the display itself, even if the visitor reloads without entering. */
export function markIntroShown(date = new Date()): void {
  lastShownDay = localDay(date)
  try {
    window.localStorage.setItem(INTRO_DAY_KEY, lastShownDay)
  } catch {
    // Storage may be disabled. Still skip repeats during this document's lifetime.
  }
}
