import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'

const jsx=await readFile(new URL('./src/pages/Landing.jsx',import.meta.url),'utf8')
const css=await readFile(new URL('./src/pages/Landing.css',import.meta.url),'utf8')

test('el CTA móvil expone el compositor sin enviar el relato',()=>{
  assert.match(jsx,/type="button" className="p20-mobile-open"/)
  assert.match(jsx,/aria-expanded=\{expanded\}/)
  assert.match(jsx,/aria-controls="p20-composer"/)
  assert.match(jsx,/requestAnimationFrame\(\(\)=>field\.current\?\.focus\(\)\)/)
  assert.doesNotMatch(jsx,/send\(\).*toggleCompose/)
})

test('Escape cierra el compositor, devuelve el foco y conserva el estado text',()=>{
  assert.match(jsx,/e\.key==='Escape'/)
  assert.match(jsx,/setComposeOpen\(false\);opener\.current\?\.focus\(\)/)
  assert.doesNotMatch(jsx,/setText\(''\)/)
})

test('el ajuste queda acotado al punto de quiebre móvil',()=>{
  const mobile=css.slice(css.indexOf('@media(max-width:720px)'))
  assert.match(mobile,/font-size:clamp\(34px,9vw,46px\)/)
  assert.match(mobile,/\.p20-compose\{display:none;/)
  assert.match(mobile,/\.p20-compose\.is-open\{display:block\}/)
  assert.match(mobile,/max-height:190px/)
})
