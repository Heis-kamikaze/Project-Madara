import { Children, isValidElement, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronDown } from 'lucide-react'

type Option = { value: string; children: ReactNode; disabled?: boolean }
type Props = { value: string; onValueChange: (value: string) => void; children: ReactNode; disabled?: boolean; required?: boolean; className?: string; 'aria-label'?: string }

/** A controlled select-only combobox. The visually hidden select preserves form validity. */
export default function AtelierSelect({ value, onValueChange, children, disabled, required, className, 'aria-label': ariaLabel }: Props) {
  const options = Children.toArray(children).flatMap(child => isValidElement<Option>(child) && child.type === 'option' ? [child.props] : [])
  const id = useId(), root = useRef<HTMLDivElement>(null), trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false), [active, setActive] = useState(0)
  const [label, setLabel] = useState('Choose an option')
  const selected = options.findIndex(o => o.value === value)
  useEffect(() => {
    const field = root.current?.closest('label')
    const text = field?.querySelector(':scope > span')?.textContent || field?.firstChild?.textContent
    if (text?.trim()) setLabel(text.trim())
  }, [])
  useEffect(() => {
    if (!open) return
    const close = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [open])
  useEffect(() => { if (open) document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: 'nearest' }) }, [open, active, id])
  const begin = () => { setActive(selected >= 0 && !options[selected].disabled ? selected : options.findIndex(o => !o.disabled)); setOpen(true) }
  const choose = (i: number) => { const o = options[i]; if (!o || o.disabled) return; setOpen(false); onValueChange(o.value); trigger.current?.focus() }
  const step = (direction: number) => {
    let i = active
    for (let n = 0; n < options.length; n++) { i = (i + direction + options.length) % options.length; if (!options[i].disabled) { setActive(i); break } }
  }
  return <div ref={root} className={`atelier-select ${className ?? ''}`} onBlur={e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}>
    <button ref={trigger} type="button" className="atelier-control atelier-select-trigger" role="combobox" aria-label={`${ariaLabel || label}: ${options[selected]?.children && typeof options[selected].children === 'string' ? options[selected].children : value || 'Select'}`} aria-expanded={open} aria-controls={id} aria-haspopup="listbox" aria-activedescendant={open && active >= 0 ? `${id}-${active}` : undefined} aria-required={required} disabled={disabled} onClick={() => open ? setOpen(false) : begin()} onKeyDown={e => {
      if (e.key === 'Escape') { if (open) { e.preventDefault(); e.stopPropagation(); setOpen(false) } }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!open) begin(); else step(e.key === 'ArrowDown' ? 1 : -1) }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (open) choose(active); else begin() }
      else if (open && (e.key === 'Home' || e.key === 'End')) { e.preventDefault(); setActive(e.key === 'Home' ? options.findIndex(o => !o.disabled) : options.map(o => !o.disabled).lastIndexOf(true)) }
      else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { const i = options.findIndex(o => !o.disabled && typeof o.children === 'string' && o.children.toLowerCase().startsWith(e.key.toLowerCase())); if (i >= 0) { e.preventDefault(); setOpen(true); setActive(i) } }
    }}><span>{options[selected]?.children ?? 'Select'}</span><ChevronDown size={17} strokeWidth={1.5} aria-hidden="true" className={open ? 'atelier-chevron-open' : ''}/></button>
    {open && !disabled && <ul id={id} role="listbox" aria-label={ariaLabel || label} className="atelier-popover atelier-options">{options.map((o,i) => <li key={o.value} id={`${id}-${i}`} role="option" aria-selected={i === selected} aria-disabled={o.disabled} data-active={i === active} onPointerMove={e => { if (e.pointerType === 'mouse' && !o.disabled) setActive(i) }} onMouseDown={e => e.preventDefault()} onClick={e => { e.preventDefault(); choose(i) }}><span>{o.children}</span>{i === selected && <Check size={16} strokeWidth={1.6} aria-hidden="true"/>}</li>)}</ul>}
    <select className="atelier-native-proxy" aria-hidden="true" tabIndex={-1} value={value} disabled={disabled} required={required} onChange={e => onValueChange(e.target.value)} onInvalid={e => { e.preventDefault(); trigger.current?.focus(); begin() }}>{children}</select>
  </div>
}
