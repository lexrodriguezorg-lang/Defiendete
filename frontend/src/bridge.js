// Sin redirecciones ni cookies. Un enlace de prueba no autoriza llamadas a la API de cuentas.
const key='df.pilot.24'
const pc='http://127.0.0.1:8010'
const address=/^([a-z0-9-]{1,63})\.([a-zA-Z0-9_-]{43})$/
const secret=/^[A-Za-z0-9_-]{43}$/
const readSession=()=>{try{return JSON.parse(sessionStorage.getItem(key))}catch{return null}}
function store(data){try{if(data)sessionStorage.setItem(key,JSON.stringify(data));else sessionStorage.removeItem(key)}catch{}}
export function parseAccess(hash){
  const parts=address.exec(hash.replace(/^#prueba=/,''))
  if(!hash.startsWith('#prueba=')||!parts)return null
  return {name:parts[1],code:parts[2]}
}
const destination=name=>name==='pc'?pc:'https://'+name+'.trycloudflare.com'
let invitation=null,session=readSession()
const fragment=window.location.hash
if(fragment.startsWith('#prueba=')){
  invitation=parseAccess(fragment)
  history.replaceState(null,'','/')
  session=null
  store(null)
}
if(!secret.test(session?.token||'')||!/^[a-z0-9-]{1,63}$/.test(session?.name||''))session=null
export const paired=!!(invitation||session)
export const remote=(invitation||session)?.name!=='pc'
export const originLabel=remote?(invitation||session)?.name+'.trycloudflare.com':'Este equipo'
export const restored=!!session
const allow=new Map([
  ['/api/auth/invitacion',['POST']],['/api/auth/me',['GET']],['/api/auth/salir',['DELETE']],
  ['/api/chat/lina',['POST','GET']],['/api/chat/valoracion',['PUT']],['/api/workspace',['GET','PUT']]
])
export async function bridgeFetch(path,opts={}){
  const joining=path==='/api/auth/invitacion'
  const access=joining?invitation:session
  const method=opts.method||'GET'
  if(!access||typeof path!=='string'||!allow.get(path.split('?')[0])?.includes(method))throw Error('Esta función no está disponible en tu sesión.')
  const origin=destination(access.name)
  const url=new URL(path,origin)
  if(url.origin!==origin||url.pathname!==path.split('?')[0])throw Error('Destino no permitido.')
  const headers=new Headers()
  if(!joining)headers.set('Authorization','Bearer '+access.token)
  if(opts.body)headers.set('Content-Type','application/json')
  try{
    return await window.fetch(url,{method,mode:'cors',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
      redirect:'error',signal:opts.signal,body:opts.body,headers,keepalive:method==='DELETE'})
  }catch(e){
    if(e.name==='AbortError')throw e
    throw Error('Se perdió la conexión. Revisa que el conector esté abierto y vuelve a intentar.')
  }
}
export async function connect(signal){
  const joining=!!invitation
  const response=await (joining?bridgeFetch('/api/auth/invitacion',{method:'POST',body:JSON.stringify({code:invitation.code}),signal}):bridgeFetch('/api/auth/me',{signal}))
  if(!response.ok)throw Error(response.status===429?'Se alcanzó el límite de esta invitación. Inicia otra sesión desde el equipo.':'La invitación o la sesión ya no está activa. Abre el enlace nuevo del equipo.')
  const data=await response.json()
  if(signal.aborted)throw new DOMException('Cancelado','AbortError')
  const user=joining?data.user:data
  const token=joining?data.access_token:session.token
  if(!secret.test(token||'')||user?.role!=='ciudadano'||user?.guest!==false||!/^[a-f0-9]{32}@piloto\.invalid$/.test(user.email))throw Error('El equipo no pudo confirmar la sesión.')
  if(joining){
    session={name:invitation.name,token}
    store(session)
    invitation=null
  }
  // La dirección interna identifica al titular en el conector. No se muestra en el portal.
  return {role:'ciudadano',token,nombre:'Mi espacio',guest:false,pilot:true}
}
export function disconnect(){
  if(session)bridgeFetch('/api/auth/salir',{method:'DELETE'}).catch(()=>{})
  session=null
  store(null)
  window.location.replace('/')
}
