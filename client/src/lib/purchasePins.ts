/** A marker can represent several purchases at the same public/staff coordinate. */
export function purchasePinLayout(count: number): { offsets: number[]; label: string | null } {
  if (!Number.isSafeInteger(count) || count < 1) return { offsets: [], label: null }
  const visible = Math.min(count, 3)
  return { offsets: Array.from({ length: visible }, (_, i) => (i - (visible - 1) / 2) * 15), label: count > 3 ? count.toLocaleString('en-US') : null }
}

export type PinSurface = { x: number; y: number; depth: number }
type Point = { x: number; y: number }
export type Needle = { foot: Point; head: Point; angle: number; length: number; depth: number }

/** Fixed-length 3D needle axis: outward normal plus a tilt toward screen-up
 * in the tangent plane. Its normal component stays positive, so the shaft
 * extends out of the surface. Orthographic projection naturally foreshortens it. */
function needleDirection(x: number, y: number, z: number) {
  const normalWeight=.95+.65*y
  const dx=normalWeight*x, dy=normalWeight*y-.65, dz=normalWeight*z
  const scale=38/Math.hypot(dx,dy,dz)
  return {x:dx*scale,y:dy*scale}
}

/** Project a tiny cluster of needles onto the sphere, rather than merely offsetting
 * a flat icon. Radius is the rendered sphere radius in CSS pixels, including zoom.
 * Each needle foot is on the visible surface; illustrative group offsets are not
 * additional geocoded purchase locations. The centre remains the true coordinate.
 */
export function projectedNeedles(count: number, surface: PinSurface, radius: number): Needle[] {
  const { offsets } = purchasePinLayout(count)
  if (!Number.isFinite(radius) || radius <= 0 || surface.depth <= 0) return []
  const px=surface.x, py=-surface.y, pz=surface.depth
  // Start horizontally at the centre, turning toward the rim tangent at either side.
  const ux=1-px*px, uy=px*Math.abs(px)
  const dot=px*ux+py*uy
  const tx=ux-dot*px, ty=uy-dot*py, tz=-dot*pz
  const norm=Math.hypot(tx,ty,tz)
  const screenFraction=Math.hypot(tx,ty)/norm
  return offsets.map(offset => {
    const a=Math.min(.22,Math.abs(offset)/(radius*Math.max(.35,screenFraction)))*Math.sign(offset)
    // Reduce separation for a pin that would otherwise wrap behind the globe.
    let arc=a
    for(let i=0;i<12 && pz*Math.cos(arc)+tz/norm*Math.sin(arc)<=.015;i++) arc*=.5
    const x=px*Math.cos(arc)+tx/norm*Math.sin(arc)
    const y=py*Math.cos(arc)+ty/norm*Math.sin(arc)
    const depth=pz*Math.cos(arc)+tz/norm*Math.sin(arc)
    const foot={x:(x-px)*radius,y:(y-py)*radius}
    const direction=needleDirection(x,y,depth)
    const length=Math.hypot(direction.x,direction.y)
    const head={x:foot.x+direction.x,y:foot.y+direction.y}
    return {foot,head,length,angle:Math.atan2(direction.x,-direction.y)*180/Math.PI,depth}
  })
}
