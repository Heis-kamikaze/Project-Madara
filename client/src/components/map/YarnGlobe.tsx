import PurchasePin from './PurchasePin'
import '../../styles/pin-alignment.css'
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { easedGlobeView, globePoint, globeRelease, initialGlobeView, rotateGlobe, type GlobeView } from '../../lib/globe'
import { countryName, type MapMarker } from '../../lib/orderMap'

const SIZE = 720
const RADIUS_RATIO = .465
const RAD = Math.PI / 180
// A real spherical surface, sampled with inverse orthographic projection. No WebGL or external tiles required.
type GlobeBuffer = { size: number; frame: ImageData; pixels: Float32Array };
const buffers = new WeakMap<HTMLCanvasElement, GlobeBuffer>();
function paint(canvas: HTMLCanvasElement, texture: ImageData, view: GlobeView, size: number) {
  if (canvas.width !== size) { canvas.width = size; canvas.height = size }
  const radius = size * RADIUS_RATIO
  const ctx = canvas.getContext('2d'); if (!ctx) return
  let buffer = buffers.get(canvas)
  if (!buffer || buffer.size !== size) {
    // Precompute screen-space sphere geometry, lighting and coverage once per resolution.
    const pixels = new Float32Array(size * size * 5)
    for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
      const x = (px + .5 - size / 2) / radius, y = (size / 2 - py - .5) / radius, q = x*x+y*y
      if (q >= 1) continue
      const z = Math.sqrt(1-q), i = (py*size+px)*5
      pixels[i]=x; pixels[i+1]=y; pixels[i+2]=z; pixels[i+3]=.65+.47*Math.max(0,-.35*x+.38*y+.85*z); pixels[i+4]=Math.min(255,(1-Math.sqrt(q))*radius*255)
    }
    buffer = { size, frame: ctx.createImageData(size,size), pixels }; buffers.set(canvas,buffer)
  }
  const { frame, pixels } = buffer, dest = frame.data, source = texture.data
  const tilt = view.latitude * RAD, lon = view.longitude * RAD, c = Math.cos(tilt), s = Math.sin(tilt)
  for (let i=0, di=0; i<pixels.length; i+=5, di+=4) {
    const alpha=pixels[i+4]; if (!alpha) continue
    const x=pixels[i], y=pixels[i+1], z=pixels[i+2], light=pixels[i+3]
    const sy=Math.max(-1,Math.min(1,y*c+z*s)), sz=z*c-y*s
    const u=((Math.atan2(x,sz)+lon+Math.PI)/(2*Math.PI)%1+1)%1, v=.5-Math.asin(sy)/Math.PI
    const si=(Math.min(texture.height-1,Math.floor(v*texture.height))*texture.width+Math.floor(u*texture.width))*4
    dest[di]=source[si]*light; dest[di+1]=source[si+1]*light; dest[di+2]=source[si+2]*light; dest[di+3]=alpha
  }
  ctx.putImageData(frame,0,0)
}

export default function YarnGlobe({ markers, precise }: { markers: readonly MapMarker[]; precise: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null), [texture, setTexture] = useState<ImageData | null>(null)
  const [view, setView] = useState(initialGlobeView), [selectedKey, setSelectedKey] = useState(''), [zoom, setZoom] = useState(1)
  const [unavailable, setUnavailable] = useState(false)
  const drag = useRef<{ id: number; x: number; y: number; time: number; vx: number; vy: number } | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  const [moving, setMoving] = useState(false)
  const [renderSize, setRenderSize] = useState(SIZE)
  useEffect(() => {
    const node = stage.current; if (!node || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width
      if (width > 0) setRenderSize(Math.max(300, Math.min(SIZE, Math.round(width * Math.min(window.devicePixelRatio || 1, 1.5)))))
    })
    observer.observe(node); return () => observer.disconnect()
  }, [])
  const dragFrame = useRef<number | null>(null)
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
    if (texture && canvas.current) paint(canvas.current, texture, view, moving ? Math.min(renderSize, renderSize <= 480 ? 300 : 420) : renderSize)
  }, [texture,view,moving,renderSize])
  useEffect(() => () => { if (turnFrame.current !== null) cancelAnimationFrame(turnFrame.current); if (dragFrame.current !== null) cancelAnimationFrame(dragFrame.current) }, [])
  const commitView = (next: GlobeView) => { currentView.current = next; setView(next) }
  const cancelTurn = () => {
    if (turnFrame.current !== null) cancelAnimationFrame(turnFrame.current)
    turnFrame.current = null; targetView.current = currentView.current
  }
  const easeTo = (next: GlobeView, duration = 360) => {
    cancelTurn(); targetView.current = next
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (motion.matches || !texture) { commitView(next); setMoving(false); return }
    setMoving(true)
    const from = currentView.current, started = performance.now()
    const step = (now: number) => {
      const progress = motion.matches ? 1 : Math.min(1, (now - started) / duration)
      commitView(easedGlobeView(from, next, progress))
      turnFrame.current = progress < 1 ? requestAnimationFrame(step) : null
      if (progress === 1) setMoving(false)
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
    if (e.button !== 0 || !e.isPrimary || drag.current || (e.target instanceof Element && e.target.closest('button'))) return
    cancelTurn(); setMoving(true)
    drag.current = { id:e.pointerId,x:e.clientX,y:e.clientY,time:performance.now(),vx:0,vy:0 }; e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current; if (!d || d.id !== e.pointerId) return
    const factor = 180 / Math.max(200,e.currentTarget.clientWidth) / zoom
    const dx = (d.x-e.clientX)*factor, dy = (e.clientY-d.y)*factor
    const now = performance.now(), dt = Math.max(8, now-d.time)
    targetView.current = rotateGlobe(targetView.current,dx,dy)
    const weight = 1-Math.exp(-dt/35)
    drag.current = {id:e.pointerId,x:e.clientX,y:e.clientY,time:now,vx:d.vx*(1-weight)+dx/dt*weight,vy:d.vy*(1-weight)+dy/dt*weight}
    if (dragFrame.current === null) dragFrame.current = requestAnimationFrame(() => {
      dragFrame.current = null; commitView(targetView.current)
    })
  }
  const stop = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current; if (!d || d.id !== e.pointerId) return
    drag.current = null
    if (dragFrame.current !== null) { cancelAnimationFrame(dragFrame.current); dragFrame.current = null }
    const from = targetView.current; commitView(from)
    const next = globeRelease(from, d.vx, d.vy, performance.now()-d.time)
    if (e.type === 'pointerup' && next !== from && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) easeTo(next, 450)
    else setMoving(false)
  }
  // Horizontal trackpad scrolling and Shift+wheel rotate; ordinary vertical scrolling remains page scrolling.
  const wheelTurn = useRef(turn)
  useLayoutEffect(() => { wheelTurn.current = turn })
  useEffect(() => {
    const node = stage.current; if (!node) return
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || drag.current || (!e.shiftKey && Math.abs(e.deltaX) <= Math.abs(e.deltaY))) return
      e.preventDefault()
      const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? node.clientWidth : 1
      wheelTurn.current(Math.max(-45, Math.min(45, (e.deltaX || e.deltaY)*scale*.16)),0)
    }
    node.addEventListener('wheel', wheel, {passive:false})
    return () => node.removeEventListener('wheel', wheel)
  }, [])
  return <div className="yarn-experience">
    <div ref={stage} className="yarn-stage" style={{ touchAction: 'pan-y pinch-zoom' }} data-zoomed={zoom>1} onPointerDown={start} onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}>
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
