export type GlobeView = { latitude: number; longitude: number }
const radians = Math.PI / 180
export const initialGlobeView: GlobeView = { latitude: 12, longitude: 10 }
export function rotateGlobe(view: GlobeView, dx: number, dy: number): GlobeView {
  return { longitude: ((view.longitude + dx + 180) % 360 + 360) % 360 - 180, latitude: Math.max(-85, Math.min(85, view.latitude + dy)) }
}
/** Orthographic projection of a point on a unit sphere, with positive depth toward the viewer. */
export function globePoint(latitude: number, longitude: number, view: GlobeView) {
  const lat = latitude * radians, delta = (longitude - view.longitude) * radians, tilt = view.latitude * radians
  const y = Math.sin(lat), z = Math.cos(lat) * Math.cos(delta)
  return { x: Math.cos(lat) * Math.sin(delta), y: y * Math.cos(tilt) - z * Math.sin(tilt), depth: y * Math.sin(tilt) + z * Math.cos(tilt) }
}

/** Shortest-arc, cubic ease-out for keyboard/control navigation; direct dragging stays linear. */
export function easedGlobeView(from: GlobeView, to: GlobeView, progress: number): GlobeView {
  const t = Math.max(0, Math.min(1, progress))
  if (t === 1) return to
  const ease = 1 - (1 - t) ** 3
  const delta = ((to.longitude - from.longitude + 540) % 360 + 360) % 360 - 180
  return { latitude: from.latitude + (to.latitude - from.latitude) * ease, longitude: ((from.longitude + delta * ease + 540) % 360 + 360) % 360 - 180 }
}

/** Bounded release travel: velocity is degrees/ms, and the final animation eases to rest. */
export function globeRelease(view: GlobeView, vx: number, vy: number, idleMs: number): GlobeView {
  if (idleMs > 100 || Math.hypot(vx, vy) < .015) return view
  const clamp = (v: number) => Math.max(-65, Math.min(65, v * 150))
  return rotateGlobe(view, clamp(vx), clamp(vy))
}
