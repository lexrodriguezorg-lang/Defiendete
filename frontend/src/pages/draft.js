// Borrador efímero de esta pestaña. Nunca viaja en la URL ni se envía por sí solo.
// sessionStorage permite retomar tras una recarga, pero desaparece al cerrar la pestaña.
const KEY = 'df_pending_draft_v1'
const MAX_AGE = 8 * 60 * 60 * 1000

function load() {
  try {
    const item = JSON.parse(sessionStorage.getItem(KEY) || 'null')
    if (!item?.id || typeof item.text !== 'string' || Date.now() - item.updatedAt > MAX_AGE) {
      sessionStorage.removeItem(KEY)
      return null
    }
    return item
  } catch {
    sessionStorage.removeItem(KEY)
    return null
  }
}

function save(item) {
  try { sessionStorage.setItem(KEY, JSON.stringify(item)); return true }
  catch { return false }
}

const ownerKey = owner => owner ? String(owner).trim().toLowerCase() : ''
const allowed = (item, owner) => !item.owner || item.owner === ownerKey(owner)

export function activeDraftId(owner) {
  const item = load()
  return item && allowed(item, owner) ? item.id : ''
}

export function startDraft(text) {
  const current = load()
  const now = Date.now()
  const item = current && !current.owner
    ? {...current, text, updatedAt: now}
    : {id: crypto.randomUUID(), text, owner: '', createdAt: now, updatedAt: now}
  save(item)
  return item.id
}

export function readDraft(id, owner) {
  const item = load()
  if (!item || item.id !== id || !allowed(item, owner)) return ''
  const claimed = ownerKey(owner)
  if (!item.owner && claimed) save({...item, owner: claimed, updatedAt: Date.now()})
  return item.text
}

export function updateDraft(id, text, owner) {
  const item = load()
  if (!item || item.id !== id || !allowed(item, owner)) return false
  return save({...item, text, owner: item.owner || ownerKey(owner), updatedAt: Date.now()})
}

export function clearDraft(id, owner) {
  const item = load()
  if (!item) return true
  if (id && (item.id !== id || !allowed(item, owner))) return false
  sessionStorage.removeItem(KEY)
  return true
}
