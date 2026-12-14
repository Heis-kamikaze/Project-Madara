import { useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import './AdminChatSheet.css'
import { chatSheetGesture } from './chatSheetGesture'

/** Native dialog provides modal focus containment and Escape support. The handle
 * owns the drag so scrolling messages or selecting text cannot dismiss the chat. */
export default function AdminChatSheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const titleId = useId()
  const [expanded, setExpanded] = useState(false)
  const [offset, setOffset] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [closing, setClosing] = useState(false)
  const drag = useRef<{ id: number; y: number; time: number } | null>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialog.showModal()
    closeRef.current?.focus()
    return () => {
      if (closeTimer.current) clearTimeout(closeTimer.current)
      if (dialog.open) dialog.close()
      document.body.style.overflow = overflow
      if (previous?.isConnected) previous.focus()
    }
  }, [])

  function dismiss() {
    if (closing) return
    drag.current = null
    setDragging(false)
    setClosing(true)
    closeTimer.current = setTimeout(onClose, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220)
  }

  function begin(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0 || closing) return
    drag.current = { id: e.pointerId, y: e.clientY, time: performance.now() }
    e.currentTarget.setPointerCapture(e.pointerId)
    setDragging(true)
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id !== e.pointerId) return
    const delta = e.clientY - drag.current.y
    setOffset(delta >= 0 ? delta : expanded ? 0 : Math.max(-80, delta * 0.25))
  }
  function finish(e: PointerEvent<HTMLDivElement>) {
    const start = drag.current
    if (!start || start.id !== e.pointerId) return
    const delta = e.clientY - start.y
    const gesture = chatSheetGesture(delta, performance.now() - start.time)
    drag.current = null
    setDragging(false)
    setOffset(0)
    if (gesture === 'close') dismiss()
    else if (gesture === 'expand') setExpanded(true)
  }
  function abortDrag() {
    drag.current = null
    setDragging(false)
    setOffset(0)
  }

  return createPortal(
    <dialog ref={dialogRef} aria-labelledby={titleId} className="admin-chat-dialog bg-bg text-ink"
      data-expanded={expanded} data-dragging={dragging} data-closing={closing}
      style={{ '--chat-drag': `${offset}px` } as CSSProperties}
      onCancel={(e) => { e.preventDefault(); dismiss() }}
      onClick={(e) => { if (e.target === e.currentTarget) dismiss() }}>
      <div className="admin-chat-sheet-content">
        <div className="admin-chat-grab" aria-hidden="true" onPointerDown={begin} onPointerMove={move} onPointerUp={finish} onPointerCancel={abortDrag} onLostPointerCapture={abortDrag}>
          <span />
        </div>
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line pb-3">
          <div className="min-w-0">
            <p className="eyebrow">Support conversation</p>
            <h2 id={titleId} className="truncate font-serif text-[20px]">{title}</h2>
          </div>
          <div className="flex shrink-0 gap-3 text-[12px]">
            <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)} className="underline underline-offset-4">{expanded ? 'Minimize' : 'Expand'}</button>
            <button ref={closeRef} type="button" aria-label="Close conversation" onClick={dismiss} className="underline underline-offset-4">Close</button>
          </div>
        </header>
        {children}
      </div>
    </dialog>, document.body,
  )
}
