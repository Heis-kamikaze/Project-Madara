/** Themed modal confirmation; native dialog supplies focus containment and Escape. */
export function atelierConfirm(message: string): Promise<boolean> {
  return new Promise(resolve => {
    const prior = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const dialog = document.createElement('dialog')
    dialog.className = 'atelier-confirm'; dialog.setAttribute('aria-label','Confirm action')
    const title = document.createElement('h2'); title.textContent = 'Confirm action'
    const body = document.createElement('p'); body.textContent = message
    const actions = document.createElement('div'); actions.className = 'atelier-confirm-actions'
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'btn btn-outline'; cancel.textContent = 'Cancel'; cancel.autofocus = true
    const confirm = document.createElement('button'); confirm.type = 'button'; confirm.className = 'btn'; confirm.textContent = 'Confirm'
    actions.append(cancel,confirm); dialog.append(title,body,actions); document.body.append(dialog)
    cancel.onclick = () => dialog.close('cancel'); confirm.onclick = () => dialog.close('confirm')
    dialog.addEventListener('close', () => { const accepted = dialog.returnValue === 'confirm'; dialog.remove(); prior?.focus(); resolve(accepted) }, { once:true })
    try { dialog.showModal(); cancel.focus() } catch { dialog.remove(); resolve(false) }
  })
}
