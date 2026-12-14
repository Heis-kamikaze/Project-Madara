/** Distinguish a deliberate swipe from a small accidental drag. */
export function chatSheetGesture(deltaY: number, elapsedMs: number): 'close' | 'expand' | 'snap' {
  const fast = Math.abs(deltaY) > 35 && elapsedMs < 220
  if (deltaY > 85 || (deltaY > 0 && fast)) return 'close'
  if (deltaY < -65 || (deltaY < 0 && fast)) return 'expand'
  return 'snap'
}
