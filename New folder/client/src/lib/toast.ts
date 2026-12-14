export type ToastKind = 'success' | 'error' | 'info'
export type Toast = { id: number; kind: ToastKind; title: string; detail?: string }
let sequence = 0
let items: Toast[] = []
const listeners = new Set<() => void>()
const timers = new Map<number, ReturnType<typeof setTimeout>>()
const recent = new Map<string, number>()
const emit = () => listeners.forEach((listener) => listener())
export const subscribeToasts = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }
export const getToasts = () => items
export function dismissToast(id: number) {
  clearTimeout(timers.get(id)); timers.delete(id)
  items = items.filter((item) => item.id !== id); emit()
}
export function notify(kind: ToastKind, title: string, detail?: string, dedupeKey?: string) {
  const now = Date.now()
  for (const [key, at] of recent) if (now - at > 60_000) recent.delete(key)
  if (dedupeKey && now - (recent.get(dedupeKey) ?? -Infinity) < 60_000) return
  if (items.some((item) => item.kind === kind && item.title === title && item.detail === detail)) return
  if (dedupeKey) recent.set(dedupeKey, now)
  if (items.length >= 4) dismissToast(items[0].id)
  const id = ++sequence
  items = [...items, { id, kind, title, detail }]; emit()
  // Errors remain available until dismissed; successful/info feedback expires.
  if (kind !== 'error') timers.set(id, setTimeout(() => dismissToast(id), 5500))
}
