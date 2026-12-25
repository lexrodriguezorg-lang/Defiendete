import test from 'node:test'
import assert from 'node:assert/strict'
import {stream} from './src/pages/linaStream.js'

function bytes(text) {
  const data = new TextEncoder().encode(text)
  return new Response(new ReadableStream({
    start(ctrl) {
      for(const v of data) ctrl.enqueue(Uint8Array.of(v))
      ctrl.close()
    }
  }), {headers:{'Content-Type':'application/x-ndjson'}})
}
test('fragmentación de caracteres y líneas', async ()=>{
  const got=[]
  await stream(bytes('{"delta":"Á"}\n{"delta":"🧪"}\n{"done":true}'), e=>got.push(e))
  assert.deepEqual(got,[{delta:"Á"},{delta:"🧪"},{done:true}])
})
test('el corte no finaliza un turno',async ()=>{
  await assert.rejects(stream(bytes('{"delta":"A"}\n'),()=>{}),/interrumpió/)
})
test('error explícito',async ()=>{
  await assert.rejects(stream(bytes('{"error":"Fallo"}\n'),()=>{}),/Fallo/)
})
