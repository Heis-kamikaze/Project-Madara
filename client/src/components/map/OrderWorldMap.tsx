import { IconArrow, IconLeft, IconUp, IconDown, IconPlus, IconMinus, IconClose, IconRefresh } from '../icons'
import { useEffect, useId, useRef, useState, type PointerEvent } from 'react'
import { countryShapes, WORLD_HEIGHT, WORLD_WIDTH } from '../../data/map/worldGeography'
import { countryName, project, type MapMarker } from '../../lib/orderMap'

const MAX_ZOOM = 128
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
type View = { x: number; y: number; zoom: number }
const INITIAL: View = { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2, zoom: 1 }
const bounded = ({ x, y, zoom }: View): View => ({
  zoom,
  x: clamp(x, WORLD_WIDTH / zoom / 2, WORLD_WIDTH - WORLD_WIDTH / zoom / 2),
  y: clamp(y, WORLD_HEIGHT / zoom / 2, WORLD_HEIGHT - WORLD_HEIGHT / zoom / 2),
})
const controlClass = 'grid min-h-10 min-w-10 place-items-center rounded-md border border-white/20 bg-[#22382f] px-2 text-sm text-white hover:bg-[#355546] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fedeaa] disabled:opacity-40'

export default function OrderWorldMap({ markers, precise, subject = 'order' }: { markers: readonly MapMarker[]; precise: boolean; subject?: 'order' | 'piece' }) {
  const noun = (count: number) => count === 1 ? subject : `${subject}s`
  const titleId = useId()
  const descriptionId = useId()
  const svgRef = useRef<SVGSVGElement>(null)
  const [viewportWidth, setViewportWidth] = useState(WORLD_WIDTH)
  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const update = () => { const width = svg.getBoundingClientRect().width; if (width > 0) setViewportWidth(width) }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(svg)
    return () => observer.disconnect()
  }, [])
  const [view, setView] = useState<View>(INITIAL)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const drag = useRef<{ id: number; x: number; y: number; view: View } | null>(null)
  const selected = markers.find((marker) => marker.key === selectedKey)
  const activeCountries = new Set(markers.map((marker) => marker.country))
  const width = WORLD_WIDTH / view.zoom
  const height = WORLD_HEIGHT / view.zoom
  const pixel = WORLD_WIDTH / viewportWidth / view.zoom

  const zoomBy = (factor: number) => setView((current) => {
    const position = selected ? project(selected.latitude, selected.longitude) : current
    return bounded({ ...position, zoom: clamp(current.zoom * factor, 1, MAX_ZOOM) })
  })
  const pan = (dx: number, dy: number) => setView((current) => bounded({ ...current, x: current.x + dx * WORLD_WIDTH / current.zoom / 4, y: current.y + dy * WORLD_HEIGHT / current.zoom / 4 }))
  const startDrag = (event: PointerEvent<SVGSVGElement>) => {
    if (view.zoom === 1 || event.button !== 0 || (event.target instanceof Element && event.target.closest('[data-map-marker]'))) return
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, view }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const moveDrag = (event: PointerEvent<SVGSVGElement>) => {
    const start = drag.current
    if (!start || start.id !== event.pointerId) return
    const rect = event.currentTarget.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    setView(bounded({ zoom: start.view.zoom, x: start.view.x - (event.clientX - start.x) * WORLD_WIDTH / start.view.zoom / rect.width, y: start.view.y - (event.clientY - start.y) * WORLD_HEIGHT / start.view.zoom / rect.height }))
  }
  const stopDrag = (event: PointerEvent<SVGSVGElement>) => {
    if (drag.current?.id === event.pointerId) drag.current = null
  }
  const select = (marker: MapMarker) => {
    setSelectedKey(marker.key)
    const { x, y } = project(marker.latitude, marker.longitude)
    if (Math.abs(x - view.x) > width / 2 || Math.abs(y - view.y) > height / 2) setView(bounded({ x, y, zoom: view.zoom }))
  }

  return (
    <div data-map className="space-y-3">
      <div className="overflow-hidden rounded-xl border border-white/15 bg-[#142a24]">
        <svg ref={svgRef} className={`block aspect-[2/1] w-full select-none ${view.zoom > 1 ? 'touch-none cursor-grab' : 'touch-pan-y'}`} viewBox={`${view.x - width / 2} ${view.y - height / 2} ${width} ${height}`} aria-labelledby={`${titleId} ${descriptionId}`} role="group" onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={stopDrag} onPointerCancel={stopDrag} onLostPointerCapture={stopDrag}>
          <title id={titleId}>Aradam world {subject} map</title>
          <desc id={descriptionId}>{precise ? 'Order shipping coordinates for authorized staff. Select a pin to inspect it.' : subject === 'piece' ? 'Confirmed pieces grouped by voluntarily shared country. Pins do not represent individual owners.' : 'Orders grouped by destination country. Pins represent countries, not customer locations.'} Use the controls to pan or zoom.</desc>
          <rect width={WORLD_WIDTH} height={WORLD_HEIGHT} fill="#142a24" />
          <g aria-hidden="true" fill="none" stroke="#324840" strokeWidth={0.5}>
            {[-60, -30, 0, 30, 60].map((latitude) => { const { y } = project(latitude, 0); return <path key={latitude} d={`M0,${y}H${WORLD_WIDTH}`} /> })}
            {[-150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150].map((longitude) => { const { x } = project(0, longitude); return <path key={longitude} d={`M${x},0V${WORLD_HEIGHT}`} /> })}
          </g>
          <g aria-hidden="true" fillRule="evenodd" stroke="#7e9081" strokeWidth={0.6}>
            {countryShapes.map((shape, index) => <path key={index} d={shape.path} fill={shape.code && activeCountries.has(shape.code) && !precise ? '#65856b' : '#405d50'} vectorEffect="non-scaling-stroke" />)}
          </g>
          {markers.map((marker) => {
            const { x, y } = project(marker.latitude, marker.longitude)
            if (Math.abs(x - view.x) > width / 2 || Math.abs(y - view.y) > height / 2) return null
            const radius = (precise ? (marker.count > 1 ? 11 : 6) : Math.min(20, 11 + Math.log2(marker.count) * 2)) * pixel
            const isSelected = selected?.key === marker.key
            const label = precise ? `${marker.count} ${noun(marker.count)} at a shipping location in ${countryName(marker.country)}` : `${countryName(marker.country)}: ${marker.count} ${noun(marker.count)}`
            return (
              <g key={marker.key} data-map-marker role="button" tabIndex={0} aria-label={label} aria-pressed={isSelected} className="cursor-pointer focus:outline-none focus-visible:[&>circle]:stroke-white focus-visible:[&>circle]:stroke-2" onClick={() => select(marker)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); select(marker) } }}>
                <title>{label}</title>
                <circle cx={x} cy={y} r={Math.max(radius, 12 * pixel)} fill="transparent" />
                <circle cx={x} cy={y} r={radius} fill={isSelected ? '#ffffff' : '#f0cd91'} stroke={isSelected ? '#e9b96f' : '#172a23'} strokeWidth={1.5 * pixel} />
                {!precise || marker.count > 1 ? <text x={x} y={y} dy=".35em" textAnchor="middle" fontSize={10 * pixel} fontWeight="700" fill="#16271f" pointerEvents="none">{marker.count}</text> : null}
              </g>
            )
          })}
        </svg>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2" aria-label="Map controls">
        <div className="flex flex-wrap gap-1">
          <button type="button" className={controlClass} aria-label="Zoom in" onClick={() => zoomBy(2)} disabled={view.zoom >= MAX_ZOOM}><IconPlus /></button>
          <button type="button" className={controlClass} aria-label="Zoom out" onClick={() => zoomBy(0.5)} disabled={view.zoom <= 1}><IconMinus /></button>
          <button type="button" className={controlClass} onClick={() => { setView(INITIAL); setSelectedKey(null) }} aria-label="Reset map"><span className="inline-flex items-center gap-1"><IconRefresh /> Reset</span></button>
          {selected ? <button type="button" className={controlClass} onClick={() => setView(bounded({ ...project(selected.latitude, selected.longitude), zoom: precise ? 64 : 4 }))}>Focus pin</button> : null}
        </div>
        <div className="flex gap-1" aria-label="Pan map">
          {([{ label: 'left', Symbol: IconLeft, x: -1, y: 0 }, { label: 'up', Symbol: IconUp, x: 0, y: -1 }, { label: 'down', Symbol: IconDown, x: 0, y: 1 }, { label: 'right', Symbol: IconArrow, x: 1, y: 0 }]).map((direction) => <button key={direction.label} type="button" className={controlClass} aria-label={`Pan ${direction.label}`} disabled={view.zoom === 1} onClick={() => pan(direction.x, direction.y)}><direction.Symbol /></button>)}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/70"><span><span aria-hidden="true" className="mr-1.5 inline-block size-2.5 rounded-full bg-[#f0cd91]" />{precise ? 'Verified shipping coordinates' : `Country ${subject} count`}</span><span>Natural Earth · {view.zoom}×</span></div>
      {selected ? <div className="rounded-lg border border-white/15 bg-white/5 p-4 text-sm" aria-live="polite">
        <div className="flex items-center justify-between gap-2"><strong>{countryName(selected.country)} · {selected.count} {noun(selected.count)}</strong><button type="button" className={controlClass} aria-label="Close pin details" onClick={() => setSelectedKey(null)}><IconClose /></button></div>
        {precise && selected.orders ? <><p className="mt-2 font-mono text-xs text-white/80">{selected.latitude}, {selected.longitude}</p><ul className="mt-2 max-h-40 space-y-1 overflow-auto">{selected.orders.map((order) => <li key={order.id}>{order.orderNumber}</li>)}</ul></> : <p className="mt-2 text-xs text-white/70">Country-level summary. This pin does not represent an individual location.</p>}
      </div> : null}
      {precise && markers.length > 0 ? <details className="rounded-lg border border-white/15 p-3 text-xs"><summary className="cursor-pointer">Browse loaded shipping locations ({markers.length})</summary><ul className="mt-2 max-h-60 space-y-1 overflow-auto">{markers.map((marker) => <li key={marker.key}><button type="button" className="w-full rounded px-2 py-2 text-left hover:bg-white/10" onClick={() => select(marker)}>{countryName(marker.country)} · {marker.latitude}, {marker.longitude} · {marker.count} {noun(marker.count)}</button></li>)}</ul></details> : null}
      {!precise && markers.length > 0 ? <ul aria-label={`${subject === 'piece' ? 'Pieces' : 'Orders'} by country`} className="flex flex-wrap gap-2">{markers.map((marker) => <li key={marker.key}><button type="button" aria-pressed={selectedKey === marker.key} className="rounded-full border border-white/20 px-3 py-1.5 text-xs hover:bg-white/10 aria-pressed:border-[#f0cd91] focus-visible:outline-2 focus-visible:outline-[#f0cd91]" onClick={() => select(marker)}>{countryName(marker.country)} · {marker.count.toLocaleString()}</button></li>)}</ul> : null}
    </div>
  )
}
