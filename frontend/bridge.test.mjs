import {test} from 'node:test'
import {strict as assert} from 'node:assert'

test('Los enlaces temporales solo permiten usar el conector elegido y sus rutas de prueba',async t=>{
  const token='a'.repeat(43), code='b'.repeat(43)
  for(const name of ['pc','temporal']) {
    const data=new Map(), requests=[]
    const original={fetch:globalThis.fetch,sessionStorage:globalThis.sessionStorage,history:globalThis.history,window:globalThis.window}
    const hash='#prueba='+name+'.'+code
    globalThis.sessionStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}
    globalThis.window={location:{hash},fetch:async (url,o)=>{
      requests.push({url,o})
      return Response.json({access_token:token,user:{role:'ciudadano',email:'c'.repeat(32)+'@piloto.invalid',guest:false}})
    }}
    globalThis.history={replaceState:(state,title,path)=>{assert.equal(path,'/');window.location.hash=''}}
    try {
      const b=await import('./src/bridge.js?'+name)
      assert.equal(b.paired,true)
      assert.equal(window.location.hash,'')
      assert.equal(b.remote,name!=='pc')
      assert.equal(b.parseAccess('#prueba=prueba.example.'+code),null)
      assert.equal(b.parseAccess('#prueba=pc.abc'),null)
      assert.equal(requests.length,0)
      const profile=await b.connect(new AbortController().signal)
      assert.equal(profile.nombre,'Mi espacio')
      assert.equal('email' in profile,false)
      assert.equal(JSON.stringify([...data]).includes('@piloto.invalid'),false)
      assert.equal(requests.length,1)
      assert.equal(requests[0].url.origin,name==='pc'?'http://127.0.0.1:8010':'https://temporal.trycloudflare.com')
      assert.equal(requests[0].o.credentials,'omit')
      assert.equal(requests[0].o.redirect,'error')
      assert.equal(requests[0].o.headers.has('authorization'),false)
      assert.equal(JSON.parse(requests[0].o.body).code,code)
      assert.equal(JSON.stringify([...data]).includes(code),false)
      await b.bridgeFetch('/api/workspace')
      assert.equal(requests[1].o.headers.get('authorization'),'Bearer '+token)
      for (const path of ['/api/gmail/status','/api/auth/login','https://example.org','/api/chat/lina/../../login','/api/workspace#r']) {
        await assert.rejects(()=>b.bridgeFetch(path))
      }
      await assert.rejects(()=>b.bridgeFetch('/api/workspace',{method:'DELETE'}))
      assert.equal(requests.length,2)
    } finally {Object.assign(globalThis,original)}
  }
})

import {nextPrompt,closureRequest,socialTurn,newerInput} from './src/piloto/conversacion.js'
test('Una corrección posterior deja el cierre previo en el historial aunque se rechace el reintento',()=>{
  const history=[{text:'Mi consulta'},{route:true,organized:true,text:closureRequest}]
  assert.equal(newerInput([...history,{text:'Gracias'}],1),false)
  history.push({text:'Corrijo el papel de la otra persona.',withheld:true},{text:closureRequest,withheld:true})
  assert.equal(newerInput(history,1),true)
  assert.equal(newerInput([...history,{route:true,organized:true}],4),false)
})
test('Un saludo no abre un expediente, incluso al retomar un chat anterior',()=>{
  const hello={text:'Hola, ¿en qué me puedes ayudar?',withheld:true}
  const close={text:closureRequest,route_requested:true,withheld:true}
  const message={text:'Hola, firmé como deudor solidario.'}
  for (const text of ['Hola','¡Saludos!','Buenas tardes','¿Quién eres?', 'Hola Lina, ¿a qué te dedicas?', 'Hola, buenos días. ¿Cómo estás?','¿Me puedes ayudar?',hello.text]) {
    assert.equal(socialTurn({text}),true,text)
    assert.equal(nextPrompt([{text,excluded:true}]),'')
  }
  assert.equal(nextPrompt([hello,{text:'Otro saludo',social:true},close]),'')
  assert.equal(nextPrompt([{text:closureRequest,route:true}]),'')
  assert.equal(nextPrompt([hello,{text:'Otra petición',route_requested:true}]),'')
  assert.equal(nextPrompt([hello,message]),'Ver mis próximos pasos')
  assert.equal(nextPrompt([hello,message,close]),'Organizar con lo que ya conté')
  assert.equal(nextPrompt([hello,message,{...close,withheld:false,route:true,organized:true},{text:'Gracias'}]),'')
  assert.equal(socialTurn({text:'¿Puedes ayudarme con una deuda?'}),false)
  assert.equal(socialTurn({text:'Hola, ¿cómo estás? Recibí una citación.'}),false)
})
