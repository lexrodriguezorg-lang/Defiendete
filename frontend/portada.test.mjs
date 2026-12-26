import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {createHash, webcrypto} from 'node:crypto'
import {startDraft,readDraft,clearDraft} from './src/pages/draft.js'
import {available} from './src/pages/disponibilidad.js'
import {oferta} from './src/pages/oferta.js'

const read=path=>readFileSync(new URL('src/'+path,import.meta.url))
test('Marca y titular de Defiéndete',()=>{
  assert.equal(createHash('sha256').update(read('assets/logo.png')).digest('hex'),'3c56ddb3613f7fc51abe7a7fcc45794bedc34a7485bb3805e8276816059212f7')
  const landing=read('pages/Landing.jsx').toString()
  const lines=landing.match(/lines:\[(.*?)\]/)[1].replaceAll("','"," ").slice(1,-1)
  assert.equal(lines,'En Colombia, tener la razón no basta. Hay que saber defenderla.')
  assert.equal((landing.match(/<ConsultaInicio /g)||[]).length,2)
  assert.equal(oferta,'La orientación inicial es gratis. Se cotizan la estrategia detallada y los documentos según el caso.')
  assert.doesNotMatch(landing,/Ver un ejemplo/)
})
test('El borrador solo se recupera con su identificador, una vez eliminado no se restaura',()=>{
  globalThis.crypto??=webcrypto
  const id=startDraft('texto de prueba')
  assert.equal(readDraft('otro'),'')
  assert.equal(readDraft(id),'texto de prueba')
  clearDraft()
  assert.equal(readDraft(id),'')
})
test('El HTML de Vercel no es una respuesta de IA. La prueba de conexión no incluye texto',async t=>{
  const old=globalThis.fetch
  t.after(()=>{globalThis.fetch=old})
  let calls=0
  globalThis.fetch=async (url,opts)=>{
    assert.equal(url,'/api/cases/conversar')
    assert.equal(opts.body,undefined)
    calls++
    return new Response('<html>SPA</html>',{headers:{'Content-Type':'text/html'}})
  }
  assert.deepEqual(await Promise.all([available(),available()]),[false,false])
  assert.equal(calls,1)
  globalThis.fetch=async()=>new Response('{}',{status:405,headers:{'Content-Type':'application/json','Allow':'POST'}})
  assert.equal(await available(),true)
  globalThis.fetch=async()=>{throw Error('Servicio desconectado')}
  assert.equal(await available(),false)
})
