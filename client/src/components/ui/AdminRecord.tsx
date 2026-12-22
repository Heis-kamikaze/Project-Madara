import type { ReactNode } from 'react'
import { atelierConfirm } from '../../lib/atelierConfirm'
import { Trash2 } from 'lucide-react'

export function AdminRecord({ title, meta, media, actions, children }: { title: ReactNode; meta?: ReactNode; media?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return <li className="admin-record">{media && <div className="admin-record-media">{media}</div>}<div className="admin-record-copy"><div className="admin-record-title">{title}</div>{meta && <div className="admin-record-meta">{meta}</div>}{children}</div>{actions && <div className="admin-record-actions">{actions}</div>}</li>
}

/** Only use for operations already supported by the permission-checked API. */
export function DeleteAction({ name, onDelete, pending, detail, label = 'Delete' }: { name: string; onDelete: () => void; pending: boolean; detail?: string; label?: string }) {
  return <button type="button" className="admin-delete" disabled={pending} onClick={async () => { if (await atelierConfirm(`${label} “${name}”? ${detail ?? 'This cannot be undone.'}`, { destructive: true, confirmLabel: label })) onDelete() }}><Trash2 size={15} aria-hidden="true"/>{label}</button>
}
