import {useState,useEffect,useRef} from 'react'
import {connect,disconnect,remote,originLabel,restored} from '../bridge'
import {ArrowRight, Monitor, Smartphone} from 'lucide-react'
import Logo from '../components/ui/Logo'
import './Conexion.css'

export default function Conexion({context:Context,children}){
  const [user,setUser]=useState(null)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const ctrl=useRef()
  async function start(){
    if(ctrl.current)return
    setBusy(true)
    setError('')
    const req=new AbortController()
    ctrl.current=req
    const timer=setTimeout(()=>req.abort(),35000)
    try{setUser(await connect(req.signal))}
    catch(e){
      if(ctrl.current===req)setError(e.name==='AbortError'?'El equipo tardó demasiado en responder. Inténtalo de nuevo.':e.message)
    }finally{
      clearTimeout(timer)
      if(ctrl.current===req){ctrl.current=null;setBusy(false)}
    }
  }
  useEffect(()=>{
    if(restored)start()
    return ()=>{ctrl.current?.abort();ctrl.current=null}
  },[])
  if(user)return <Context.Provider value={{user,loading:false,isAuthenticated:true,logout:disconnect,clearFirst:()=>{}}}>{children}</Context.Provider>
  if(restored&&!error)return <main className="df-site pair24"><section><Logo size={43}/><p role="status">Abriendo tu espacio…</p></section></main>
  return <main className="df-site pair24">
    <section>
      <Logo size={43}/>
      <div>{remote?<Smartphone size={17}/>:<Monitor size={17}/>} {originLabel}</div>
      <h1>{busy?'Conectando con el equipo…':'Orientación con IA'}</h1>
      {!restored&&<>
        <p>{remote?'Verifica que reconoces el enlace. Los mensajes pasan por Cloudflare y llegan al computador de quien te invitó.':'Tu consulta se procesa en este computador. Si Chrome solicita acceso a la red local, permítelo solo si abriste el conector de Defiéndete.'}</p>
        <p>Usa solo datos ficticios. La sesión es temporal. Al cerrar el conector se borran las conversaciones y el expediente.</p>
      </>}
      {error&&<p role="alert">{error}</p>}
      <button className="df-cta" onClick={start} disabled={busy}>{busy?'Conectando…':error?'Reintentar':'Conectar y abrir la portada'}<ArrowRight size={18}/></button>
      <button onClick={disconnect} disabled={busy}>Volver al sitio público</button>
    </section>
  </main>
}
