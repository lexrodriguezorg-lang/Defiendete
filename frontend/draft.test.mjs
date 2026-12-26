import test from 'node:test'
import assert from 'node:assert/strict'
class MemoryStorage{#data=new Map();getItem(k){return this.#data.has(k)?this.#data.get(k):null}setItem(k,v){this.#data.set(k,String(v))}removeItem(k){this.#data.delete(k)}clear(){this.#data.clear()}}
globalThis.sessionStorage=new MemoryStorage()
const draft=await import('./src/pages/draft.js')
test.beforeEach(()=>sessionStorage.clear())
test('conserva el borrador de la pestaña tras volver a leerlo',()=>{const id=draft.startDraft('Relato ficticio');assert.equal(draft.activeDraftId(),id);assert.equal(draft.readDraft(id),'Relato ficticio');assert.equal(draft.updateDraft(id,'Relato corregido'),true);assert.equal(draft.readDraft(id),'Relato corregido')})
test('el primer titular lo reclama y otro no puede leerlo ni borrarlo',()=>{const id=draft.startDraft('Dato ficticio');assert.equal(draft.readDraft(id,'a@example.org'),'Dato ficticio');assert.equal(draft.readDraft(id,'b@example.org'),'');assert.equal(draft.clearDraft(id,'b@example.org'),false);assert.equal(draft.readDraft(id,'a@example.org'),'Dato ficticio')})
test('el cierre explícito elimina el texto pendiente',()=>{const id=draft.startDraft('Relato ficticio');draft.readDraft(id,'a@example.org');assert.equal(draft.clearDraft(id,'a@example.org'),true);assert.equal(draft.activeDraftId('a@example.org'),'')})
