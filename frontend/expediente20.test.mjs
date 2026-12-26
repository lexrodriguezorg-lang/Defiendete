import test from 'node:test'
import assert from 'node:assert/strict'
import {getCases,getCase,candidates,closed,dateOrder,unfinished} from './src/pages/expediente20.js'
const cards=[{kind:'chat',id:'q'},{kind:'case',id:'a'},{kind:'linked',id:'b',case_id:'a'}]
test('Una ficha, dos consultas vinculadas y un saludo independiente',()=>{
  assert.deepEqual(getCases(cards),[cards[1]])
  assert.equal(getCase(cards,'b'),cards[1])
  assert.equal(getCase([cards[0]],'q'),undefined)
})
test('Solo sugiere fechas completas válidas del relato, sin duplicar fechas guardadas ni leer respuestas',()=>{
  const turns=[{text:'Se anunció para el 12 de marzo de 2025. Falta el auto del 23 de enero de 2025. 31 de febrero de 2025.',answer:'10 de enero de 2025'},{text:'El 12 de marzo de 2025.'}]
  const items=candidates(turns,[{day:'2025-01-23'}])
  assert.deepEqual(items.map(x=>x.day),['2025-03-12'])
  assert.match(items[0].source,/verificar/)
})
test('Ordena por plazo sin inventar uno y separa el trámite presentado del completado',()=>{
  assert.deepEqual([{}, {deadline:'2027-01-02'},{deadline:'2027-01-01'}].sort(dateOrder).map(t=>t.deadline),['2027-01-01','2027-01-02',undefined])
  assert.equal(closed({status:'radicado'}),false)
  assert.equal(closed({status:'completada'}),true)
  assert.equal(unfinished('x'.repeat(300)),true)
})
