import test from 'node:test'
import assert from 'node:assert/strict'

class MemoryStorage {
  #data = new Map()
  getItem(key) { return this.#data.has(key) ? this.#data.get(key) : null }
  setItem(key, value) { this.#data.set(key, String(value)) }
  removeItem(key) { this.#data.delete(key) }
  clear() { this.#data.clear() }
}

globalThis.sessionStorage = new MemoryStorage()
const draft = await import('./src/pages/draft.js')

test.beforeEach(() => sessionStorage.clear())

test('conserva el borrador anónimo de la pestaña tras volver a leerlo', () => {
  const id = draft.startDraft('Relato ficticio')
  assert.equal(draft.activeDraftId(), id)
  assert.equal(draft.readDraft(id), 'Relato ficticio')
  assert.equal(draft.updateDraft(id, 'Relato corregido'), true)
  assert.equal(draft.readDraft(id), 'Relato corregido')
})

test('el primer titular lo reclama y otro titular no puede leerlo ni borrarlo', () => {
  const id = draft.startDraft('Dato privado ficticio')
  assert.equal(draft.readDraft(id, 'a@example.org'), 'Dato privado ficticio')
  assert.equal(draft.readDraft(id, 'b@example.org'), '')
  assert.equal(draft.activeDraftId('b@example.org'), '')
  assert.equal(draft.clearDraft(id, 'b@example.org'), false)
  assert.equal(draft.readDraft(id, 'a@example.org'), 'Dato privado ficticio')
})

test('el cierre explícito elimina el texto pendiente', () => {
  const id = draft.startDraft('Relato ficticio')
  draft.readDraft(id, 'a@example.org')
  assert.equal(draft.clearDraft(id, 'a@example.org'), true)
  assert.equal(draft.activeDraftId('a@example.org'), '')
  assert.equal(draft.readDraft(id, 'a@example.org'), '')
})
