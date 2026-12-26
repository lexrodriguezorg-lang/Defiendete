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
      await b.connect(new AbortController().signal)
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
