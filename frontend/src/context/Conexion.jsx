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
  return <main className="df-site pair24">
    <section>
      <Logo size={43}/>
      <div>{remote?<Smartphone size={17}/>:<Monitor size={17}/>} {originLabel}</div>
      <h1>{busy?'Conectando con el equipo…':'Probar la orientación con IA'}</h1>
      <p>{remote?'Comprueba que el enlace corresponde al conector de tu equipo. El texto pasa por Cloudflare y llega al PC de quien inició la prueba.':'La consulta se procesa en este PC. Si Chrome pide permiso para acceder a la red local, autorízalo solo si abriste el conector de Defiéndete.'}</p>
      <p>Usa un caso de prueba sin datos personales. El panel es temporal y se pierde al cerrar el conector. No se necesita contraseña.</p>
      {error&&<p role="alert">{error}</p>}
      <button className="df-cta" onClick={start} disabled={busy}>{busy?'Conectando…':error?'Reintentar':'Conectar y abrir la portada'}<ArrowRight size={18}/></button>
      <button onClick={disconnect} disabled={busy}>Volver al sitio público</button>
    </section>
  </main>
}
