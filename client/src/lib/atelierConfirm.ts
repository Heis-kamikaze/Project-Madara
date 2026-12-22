/** Native dialog retains focus containment and Escape; destructive actions are explicit. */
export function atelierConfirm(message: string, options: { destructive?: boolean; confirmLabel?: string } = {}): Promise<boolean> {
  return new Promise(resolve => {
    const prior = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const dialog = document.createElement('dialog')
    dialog.className = 'atelier-confirm'; dialog.setAttribute('aria-label',options.destructive ? 'Confirm deletion' : 'Confirm action')
    const title = document.createElement('h2'); title.textContent = options.destructive ? 'Confirm deletion' : 'Confirm action'
    const body = document.createElement('p'); body.textContent = message
    const actions = document.createElement('div'); actions.className = 'atelier-confirm-actions'
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'btn btn-outline'; cancel.textContent = 'Cancel'; cancel.autofocus = true
    const confirm = document.createElement('button'); confirm.type = 'button'; confirm.className = options.destructive ? 'btn admin-confirm-delete' : 'btn'; confirm.textContent = options.confirmLabel ?? 'Confirm'
    actions.append(cancel,confirm); dialog.append(title,body,actions); document.body.append(dialog)
    let timer: number | undefined
    let closing = false
    const finish = (value: string) => {
      if (closing) return
      closing = true; dialog.dataset.closing = 'true'; cancel.disabled = true; confirm.disabled = true
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) dialog.close(value)
      else timer = window.setTimeout(() => dialog.close(value), 180)
    }
    cancel.onclick = () => finish('cancel'); confirm.onclick = () => finish('confirm')
    dialog.addEventListener('cancel', e => { e.preventDefault(); finish('cancel') })
    dialog.addEventListener('close', () => { window.clearTimeout(timer); const accepted = dialog.returnValue === 'confirm'; dialog.remove(); if (prior?.isConnected) prior.focus({preventScroll:true}); resolve(accepted) }, { once:true })
    try { dialog.showModal(); cancel.focus() } catch { dialog.remove(); resolve(false) }
  })
}
