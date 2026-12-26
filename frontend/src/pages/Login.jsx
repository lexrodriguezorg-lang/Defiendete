import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, Eye, EyeOff, Scale, UserRound } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import Logo from '../components/ui/Logo'
import './Auth.css'

function PasswordField({confirm=false, create=false}) {
  const [visible,setVisible]=useState(false)
  return <div className="auth-field">
    <label htmlFor={confirm?'confirm':'password'}>{confirm?'Confirma la contraseña':'Contraseña'}</label>
    <div className="auth-password">
      <input id={confirm?'confirm':'password'} name={confirm?'confirm':'password'} type={visible?'text':'password'}
        autoComplete={create?'new-password':'current-password'} required minLength={create?10:undefined}
        placeholder={create&&!confirm?'Mínimo 10 caracteres':''}/>
      <button type="button" onClick={()=>setVisible(!visible)}
        aria-label={(visible?'Ocultar':'Mostrar')+(confirm?' confirmación':' contraseña')}>
        {visible?<EyeOff/>:<Eye/>}
      </button>
    </div>
  </div>
}

export function AccessPage({create=false}) {
  const {login,register}=useAuth()
  const location=useLocation()
  const navigate=useNavigate()
  const [role,setRole]=useState(()=>new URLSearchParams(location.search).get('role')==='lawyer'?'abogado':'ciudadano')
  const lawyer=role==='abogado'
  const [loading,setLoading]=useState(false)
  const [error,setError]=useState('')

  async function submit(event){
    event.preventDefault()
    if(loading)return
    const values=Object.fromEntries(new FormData(event.currentTarget))
    const email=values.email.trim()
    const {password}=values
    if(create) {
      if(!values.nombre.trim())return setError('Escribe tu nombre.')
      if(lawyer&&!values.tp?.trim())return setError('Escribe tu número de tarjeta profesional.')
      if(new TextEncoder().encode(password).length>72)return setError('La contraseña es demasiado larga. Prueba con menos caracteres.')
      if(password!==values.confirm)return setError('Las contraseñas no coinciden.')
    }
    setError('')
    setLoading(true)
    const result=create
      ? await register({nombre:values.nombre.trim(),email,password,role,...(lawyer?{tp:values.tp.trim()}:{})})
      : await login(email,password,role)
    setLoading(false)
    if(!result.ok)return setError(result.error)
    const destination=result.role==='abogado'?'/dashboard/abogado':location.state?.draftId?'/caso':'/dashboard/usuario'
    navigate(destination,{replace:true,state:location.state})
  }

  return <main className="auth-page">
    <section className="auth-paper">
      <Link to="/" aria-label="Defiéndete, inicio"><Logo size={39}/></Link>
      <div className="auth-caption">
        <span>{lawyer?'Acceso profesional':'Espacio personal'}</span>
        <h2>{lawyer?<>Cada caso,<br/><em>en contexto.</em></>:<>Tu historia,<br/><em>en orden.</em></>}</h2>
        <p>{lawyer?'Consulta los expedientes que te han autorizado a revisar y registra tus observaciones.':'Vuelve a tus conversaciones, encuentra tus documentos y revisa las tareas pendientes de cada caso.'}</p>
      </div>
      <div className="auth-rules" aria-hidden="true"/>
      <Link to="/" className="auth-back">Volver al inicio <ArrowUpRight size={17}/></Link>
    </section>
    <div className="auth-access">
      <section className="auth-card">
        <h1>{create?'Crea tu cuenta':'Entra a tu cuenta'}</h1>
        <p>{create?'Elige cómo usarás Defiéndete en este equipo.':'Selecciona el perfil con el que te registraste.'}</p>
        <div className="auth-roles" role="group" aria-label="Tipo de cuenta">
          {[['ciudadano','Ciudadano',UserRound],['abogado','Abogado',Scale]].map(([id,title,Icon])=>
            <button type="button" key={id} disabled={loading} aria-pressed={id===role}
              onClick={()=>{setRole(id);setError('')}}><Icon size={18}/>{title}</button>)}
        </div>
        <form onSubmit={submit}>
          {create&&<div className="auth-field">
            <label htmlFor="nombre">Nombre completo</label>
            <input id="nombre" name="nombre" type="text" autoComplete="name" maxLength={100} required/>
          </div>}
          <div className="auth-field">
            <label htmlFor="email">Correo electrónico</label>
            <input id="email" name="email" type="email" autoComplete="email" placeholder="tu@correo.com" required/>
          </div>
          {create&&lawyer&&<div className="auth-field">
            <label htmlFor="tp">Número de tarjeta profesional</label>
            <input id="tp" name="tp" required/>
            <small>Cada titular debe autorizar el acceso a su expediente.</small>
          </div>}
          <PasswordField create={create}/>
          {create&&<PasswordField confirm create/>}
          {error&&<div role="alert" className="auth-error">{error}</div>}
          <button type="submit" className="auth-submit" disabled={loading}>
            {loading?'Un momento…':create?'Crear mi cuenta':'Ingresar'}<ArrowRight size={19}/>
          </button>
        </form>
        <div className="auth-footer">{create?'¿Ya tienes cuenta?':'¿Aún no tienes cuenta?'}{' '}
          <Link to={(create?'/login':'/registro')+(lawyer?'?role=lawyer':'')} state={location.state}>{create?'Ingresar':'Crear una cuenta'}</Link>
        </div>
      </section>
    </div>
  </main>
}

export default function Login(){return <AccessPage/>}
