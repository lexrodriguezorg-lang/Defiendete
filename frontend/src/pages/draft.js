// El texto de inicio no se escribe en el historial del navegador.
let pending
export function startDraft(text) {
  pending = {id:crypto.randomUUID(),text}
  return pending.id
}
export function readDraft(id) {return pending && pending.id===id ? pending.text : ''}
export function clearDraft() {pending=undefined}
