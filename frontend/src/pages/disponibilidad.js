// La ruta pública puede devolver la página HTML si el servicio aún no está conectado.
// Comprobamos el método disponible sin enviar el texto ni abrir una cuenta.
export const chatUrl='/api/cases/conversar'
export const local={mode:'same-origin',redirect:'error',cache:'no-store',referrerPolicy:'no-referrer'}
let check
export function available(){
  if(check)return check
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),6500)
  check=fetch(chatUrl,{...local,signal:controller.signal}).then(r=>
    Boolean(r.status===405 && /\bPOST\b/i.test(r.headers.get('allow')||'') && r.headers.get('content-type')?.includes('application/json'))
  ).catch(()=>false).finally(()=>{clearTimeout(timer);check=null})
  return check
}
