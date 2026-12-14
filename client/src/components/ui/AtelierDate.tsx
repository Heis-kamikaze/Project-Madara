import { useEffect, useId, useRef, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Check, X } from 'lucide-react'
const pad = (n: number) => String(n).padStart(2, '0')
const dateKey = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`
const today = () => { const d = new Date(); return dateKey(d.getFullYear(), d.getMonth(), d.getDate()) }
const toCursor = (v: string) => { const [y,m] = (v || today()).split('-').map(Number); return { y, m: m - 1 } }
export default function AtelierDate({ value, onValueChange, withTime = false, required = false }: { value: string; onValueChange: (v: string) => void; withTime?: boolean; required?: boolean }) {
  const id = useId(), root = useRef<HTMLDivElement>(null), trigger = useRef<HTMLButtonElement>(null)
  const [open,setOpen] = useState(false), [cursor,setCursor] = useState(() => toCursor(value)), [draft,setDraft] = useState(value), [label,setLabel] = useState('Choose date')
  useEffect(() => { const field = root.current?.closest('label'); const name = field?.querySelector(':scope > span')?.textContent || field?.firstChild?.textContent; if (name?.trim()) setLabel(name.trim()) }, [])
  useEffect(() => { if (!open) return; const close = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false) }; document.addEventListener('pointerdown',close); return () => document.removeEventListener('pointerdown',close) },[open])
  const begin = () => { setDraft(value); setCursor(toCursor(value)); setOpen(true) }
  const finish = (v: string) => { onValueChange(v); setOpen(false); trigger.current?.focus() }
  const shift = (n: number) => { const d = new Date(cursor.y,cursor.m+n,1); setCursor({y:d.getFullYear(),m:d.getMonth()}) }
  const first = new Date(cursor.y,cursor.m,1), count = new Date(cursor.y,cursor.m+1,0).getDate()
  const date = draft.slice(0,10), time = draft.slice(11) || '09:00'
  const selectDay = (day: string) => setDraft(withTime ? `${day}T${time}` : day)
  const shown = value ? new Intl.DateTimeFormat(undefined, { dateStyle:'medium', ...(withTime ? { timeStyle:'short' } : {}) }).format(new Date(withTime ? value : `${value}T00:00`)) : 'Select date'
  return <div className="atelier-date" ref={root} onKeyDown={e => { if (e.key === 'Escape' && open) { e.preventDefault(); e.stopPropagation(); setOpen(false); trigger.current?.focus() } }} onBlur={e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}>
    <button ref={trigger} type="button" className="atelier-control atelier-select-trigger" aria-label={`${label}: ${shown}`} aria-haspopup="dialog" aria-expanded={open} aria-controls={id} onClick={() => open ? setOpen(false) : begin()}><span>{shown}</span><CalendarDays size={17} strokeWidth={1.5} aria-hidden="true"/></button>
    {open && <section id={id} role="dialog" aria-label={label} className="atelier-popover atelier-calendar">
      <header><button type="button" aria-label="Previous month" onClick={() => shift(-1)}><ChevronLeft size={18}/></button><strong aria-live="polite">{new Intl.DateTimeFormat(undefined,{month:'long',year:'numeric'}).format(first)}</strong><button type="button" aria-label="Next month" onClick={() => shift(1)}><ChevronRight size={18}/></button></header>
      <div className="atelier-calendar-grid">{['Su','Mo','Tu','We','Th','Fr','Sa'].map(d => <span key={d}>{d}</span>)}{Array.from({length:first.getDay()},(_,i) => <span key={`empty-${i}`}/>)}{Array.from({length:count},(_,i) => {const k = dateKey(cursor.y,cursor.m,i+1); return <button key={k} type="button" aria-pressed={date===k} aria-current={today()===k?'date':undefined} aria-label={new Date(`${k}T00:00`).toLocaleDateString(undefined,{dateStyle:'full'})} onClick={() => selectDay(k)}>{i+1}</button>})}</div>
      <div className="atelier-calendar-shortcuts"><button type="button" onClick={() => { setCursor(toCursor(today())); selectDay(today()) }}>Today</button>{!required && <button type="button" onClick={() => finish('')}><X size={14}/> Clear</button>}</div>
      {withTime && <div className="atelier-time" aria-label="Local time"><span>Local time</span><input aria-label="Hour (24-hour)" type="number" min={0} max={23} value={Number(time.slice(0,2))} onChange={e => setDraft(`${date||today()}T${pad(Math.max(0,Math.min(23,Number(e.target.value))))}:${time.slice(3,5)}`)}/><span>:</span><input aria-label="Minute" type="number" min={0} max={59} value={Number(time.slice(3,5))} onChange={e => setDraft(`${date||today()}T${time.slice(0,2)}:${pad(Math.max(0,Math.min(59,Number(e.target.value))))}`)}/></div>}
      <button type="button" className="btn btn-block" disabled={!date} onClick={() => finish(draft)}><Check size={15}/> Apply</button>
    </section>}
    <input className="atelier-native-proxy" aria-hidden="true" tabIndex={-1} type={withTime?'datetime-local':'date'} value={value} required={required} onChange={e => onValueChange(e.target.value)} onInvalid={e => { e.preventDefault(); trigger.current?.focus(); begin() }}/>
  </div>
}
