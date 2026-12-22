import PurchasePin from './PurchasePin'
import '../../styles/pin-alignment.css'
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { easedGlobeView, globePoint, initialGlobeView, rotateGlobe, type GlobeView } from '../../lib/globe'
import { countryName, type MapMarker } from '../../lib/orderMap'

const SIZE = 720
const RADIUS_RATIO = .465
const R = SIZE * RADIUS_RATIO
const RAD = Math.PI / 180
// A real spherical surface, sampled with inverse orthographic projection. No WebGL or external tiles required.
function paint(canvas: HTMLCanvasElement, texture: ImageData, view: GlobeView) {
  const ctx = canvas.getContext('2d'); if (!ctx) return
  const frame = ctx.createImageData(SIZE, SIZE), dest = frame.data, source = texture.data
  const tilt = view.latitude * RAD, lon = view.longitude * RAD, c = Math.cos(tilt), s = Math.sin(tilt)
  for (let py = 0; py < SIZE; py++) for (let px = 0; px < SIZE; px++) {
    const x = (px + .5 - SIZE / 2) / R, y = (SIZE / 2 - py - .5) / R, q = x*x + y*y
    if (q >= 1) continue
    const z = Math.sqrt(1-q), sy = Math.max(-1, Math.min(1, y*c + z*s)), sz = z*c-y*s
    const u = ((Math.atan2(x,sz)+lon+Math.PI)/(2*Math.PI)%1+1)%1, v = .5-Math.asin(sy)/Math.PI
    const si = (Math.min(texture.height-1,Math.floor(v*texture.height))*texture.width+Math.floor(u*texture.width))*4
    const di = (py*SIZE+px)*4, light = .65+.47*Math.max(0, -.35*x+.38*y+.85*z)
    dest[di] = source[si]*light; dest[di+1] = source[si+1]*light; dest[di+2] = source[si+2]*light
    dest[di+3] = Math.min(255,(1-Math.sqrt(q))*R*255)
  }
  ctx.putImageData(frame,0,0)
}

export default function YarnGlobe({ markers, precise }: { markers: readonly MapMarker[]; precise: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null), [texture, setTexture] = useState<ImageData | null>(null)
  const [view, setView] = useState(initialGlobeView), [selectedKey, setSelectedKey] = useState(''), [zoom, setZoom] = useState(1)
  const [unavailable, setUnavailable] = useState(false)
  const drag = useRef<{ id: number; x: number; y: number } | null>(null)
  const currentView = useRef(initialGlobeView), targetView = useRef(initialGlobeView), turnFrame = useRef<number | null>(null)
  const selected = markers.find(m => m.key === selectedKey)
  useEffect(() => {
    let active = true
    const img = new Image()
    img.onload = () => {
      if (!active) return
      try {
        const surface = document.createElement('canvas'); surface.width = img.width; surface.height = img.height
        const ctx = surface.getContext('2d'); if (!ctx || !canvas.current?.getContext('2d')) throw Error('Canvas unavailable')
        ctx.drawImage(img,0,0); setTexture(ctx.getImageData(0,0,img.width,img.height))
      } catch { setUnavailable(true) }
    }
    img.onerror = () => { if (active) setUnavailable(true) }
    img.src = `${import.meta.env.BASE_URL}yarn-earth.jpg?v=2`
    return () => { active = false }
  }, [])
  // Canvas and marker positions commit in the same frame.
  useLayoutEffect(() => {
    if (texture && canvas.current) paint(canvas.current, texture, view)
  }, [texture,view])
  useEffect(() => () => { if (turnFrame.current !== null) cancelAnimationFrame(turnFrame.current) }, [])
  const commitView = (next: GlobeView) => { currentView.current = next; setView(next) }
  const cancelTurn = () => {
    if (turnFrame.current !== null) cancelAnimationFrame(turnFrame.current)
    turnFrame.current = null; targetView.current = currentView.current
  }
  const easeTo = (next: GlobeView) => {
    cancelTurn(); targetView.current = next
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (motion.matches || !texture) { commitView(next); return }
    const from = currentView.current, started = performance.now()
    const step = (now: number) => {
      const progress = motion.matches ? 1 : Math.min(1, (now - started) / 360)
      commitView(easedGlobeView(from, next, progress))
      turnFrame.current = progress < 1 ? requestAnimationFrame(step) : null
    }
    turnFrame.current = requestAnimationFrame(step)
  }
  const choose = (key: string) => {
    setSelectedKey(key)
    const m = markers.find(marker => marker.key === key)
    if (m) easeTo({ latitude: m.latitude, longitude: m.longitude })
  }
  const turn = (dx: number,dy: number) => easeTo(rotateGlobe(targetView.current,dx,dy))
  const start = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target instanceof Element && e.target.closest('button'))) return
    cancelTurn()
    drag.current = { id:e.pointerId,x:e.clientX,y:e.clientY }; e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current; if (!d || d.id !== e.pointerId) return
    const factor = 180 / Math.max(200,e.currentTarget.clientWidth) / zoom
    const next = rotateGlobe(currentView.current,(d.x-e.clientX)*factor,(e.clientY-d.y)*factor)
    targetView.current = next; commitView(next); drag.current = {id:e.pointerId,x:e.clientX,y:e.clientY}
  }
  const stop = (e: PointerEvent<HTMLDivElement>) => { if (drag.current?.id === e.pointerId) drag.current = null }
  return <div className="yarn-experience">
    <div className="yarn-stage" data-zoomed={zoom>1} onPointerDown={start} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}>
      <div className="yarn-sphere" style={{ transform:`scale(${zoom})` }}>
        <canvas ref={canvas} width={SIZE} height={SIZE} aria-label="Rotatable three-dimensional earth made of yarn" role="img" />
        {!texture && <div className={`yarn-placeholder${unavailable ? '' : ' aradam-skeleton'}`} role="status">{unavailable ? 'Globe unavailable. Explore destinations using the list.' : <span className="sr-only">Preparing the globe…</span>}</div>}
        {texture && markers.map(m => {
          const p = globePoint(m.latitude,m.longitude,view)
          if (p.depth <= 0) return null
          // Position the button at the geographic point, then offset by the actual SVG needle tip.
          // Scaling about (0,0) keeps that tip fixed even while the parent sphere zooms.
          return <button key={m.key} type="button" className={`yarn-pin yarn-pin--anchored ${selected?.key === m.key ? 'is-selected' : ''}`} style={{left:`${50+p.x*RADIUS_RATIO*100}%`,top:`${50-p.y*RADIUS_RATIO*100}%`, zIndex: selected?.key === m.key ? 1000 : Math.round(p.depth*100), transform:`scale(${1 / zoom}) translate(-33px, -44px)`}} aria-label={`${countryName(m.country)}: ${m.count} ${m.count===1?'purchase':'purchases'}`} aria-pressed={selected?.key===m.key} onClick={() => choose(m.key)}><PurchasePin count={m.count} /></button>
        })}
      </div>
    </div>
    <div className="yarn-controls" aria-label="Globe controls">
      <button type="button" onClick={() => turn(-30,0)} aria-label="Rotate left">←</button><button type="button" onClick={() => turn(30,0)} aria-label="Rotate right">→</button><button type="button" onClick={() => turn(0,20)} aria-label="Rotate north">↑</button><button type="button" onClick={() => turn(0,-20)} aria-label="Rotate south">↓</button>
      <button type="button" onClick={() => setZoom(z=>Math.max(1,z-.15))} disabled={zoom<=1} aria-label="Zoom out">−</button><button type="button" onClick={() => setZoom(z=>Math.min(1.6,z+.15))} disabled={zoom>=1.6} aria-label="Zoom in">+</button><button type="button" onClick={() => {easeTo(initialGlobeView);setZoom(1);setSelectedKey('')}}>Reset</button>
    </div>
    <div className="yarn-destinations">
      <label htmlFor="yarn-destination">Explore a destination</label>
      <select id="yarn-destination" value={selected?.key ?? ''} onChange={e => choose(e.target.value)} disabled={!markers.length}>
        <option value="">{markers.length ? 'Choose a location' : 'No destinations available'}</option>
        {markers.map(m => <option key={m.key} value={m.key}>{countryName(m.country)}{precise ? ` · ${m.latitude.toFixed(3)}, ${m.longitude.toFixed(3)}` : ''} ({m.count})</option>)}
      </select>
      {selected && <div className="yarn-selection" aria-live="polite"><strong>{countryName(selected.country)}</strong><span>{selected.count} {selected.count===1?'purchase':'purchases'}{precise ? ` · ${selected.latitude.toFixed(5)}, ${selected.longitude.toFixed(5)}` : ''}</span>{precise && selected.orders?.map(o=><span key={o.id}>{o.orderNumber}</span>)}</div>}
    </div>
  </div>
}
