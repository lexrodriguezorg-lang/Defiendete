import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { ArrowUpRight, ArrowUp, Menu, X, UserRound } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import Logo from './ui/Logo'
import '../styles/public.css'

const links=[
  ['/de-que-se-trata','Cómo funciona'],
  ['/precios','Servicios y precios'],
  ['/abogados','Para abogados'],
  ['/preguntas-frecuentes','Preguntas frecuentes']
]

export default function SiteLayout({children}){
  const {user}=useAuth()
  const {pathname}=useLocation()
  const [open,setOpen]=useState(false)
  const trigger=useRef()
  const close=()=>setOpen(false)
  useEffect(close,[pathname])
  useEffect(()=>{
    if(!open)return
    function escape(e){if(e.key==='Escape'){close();trigger.current?.focus()}}
    document.addEventListener('keydown',escape)
    return ()=>document.removeEventListener('keydown',escape)
  },[open])
  const destination=user?user.guest?'/caso':'/dashboard':'/login'
  const label=user?user.guest?'Mi consulta':user.role==='abogado'?'Mi espacio':'Mi expediente':'Ingresar'
  return <div className={'df-site '+(pathname==='/'?'df-cover':'df-inner')}>
    <header className="df-mast" data-menu={open} onBlur={e=>{if(e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))close()}}>
      <div className="df-width df-mast-inner">
        <Link to="/" className="df-signature" aria-label="Defiéndete, inicio" onClick={()=>{close();window.scrollTo(0,0)}}><Logo size={46}/></Link>
        <button type="button" className="df-toggle" ref={trigger} aria-label={open?'Cerrar menú':'Abrir menú'} aria-controls="df-primary" aria-expanded={open} onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button>
        <nav id="df-primary" className="df-main-links" data-open={open} aria-label="Navegación principal">
          {links.map(([to,title])=><NavLink key={to} to={to} onClick={close}>{title}<ArrowUpRight size={18}/></NavLink>)}
        </nav>
        <Link to={destination} className="df-access" onClick={close}><UserRound size={17} strokeWidth={1.75}/>{label}</Link>
      </div>
    </header>
    {open&&<button className="df-dim" onClick={close} tabIndex={-1} aria-label="Volver al contenido"/>}
    {children}
    {pathname==='/'?<footer className="df-footer landing-signoff">
      <div className="inner23">
        <Link to="/" className="df-signature" aria-label="Defiéndete, volver al inicio" onClick={()=>window.scrollTo(0,0)}><Logo size={32}/></Link>
        <p>La orientación inicial usa IA y puede contener errores. Verifica la información con tus documentos. La representación legal se acuerda con un abogado.</p>
        <small>© {new Date().getFullYear()} · Hecho en Colombia</small>
      </div>
    </footer>:<footer className="df-footer">
      <div className="df-width df-footer-inner">
        <Link to="/" className="df-signature" aria-label="Defiéndete, inicio" onClick={()=>window.scrollTo(0,0)}><Logo size={37}/></Link>
        <nav aria-label="Pie de página">{links.map(([to,title])=><Link key={to} to={to} onClick={()=>window.scrollTo(0,0)}>{title}</Link>)}</nav>
        <button onClick={()=>window.scrollTo({top:0,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})} aria-label="Volver arriba"><ArrowUp/></button>
      </div>
      <div className="df-width df-credits"><small>© {new Date().getFullYear()} Defiéndete · Colombia</small><small>La orientación inicial usa IA. Verifica los datos con tus documentos.</small></div>
    </footer>}
  </div>
}

export function ConsultationLink({children='Iniciar consulta'}){
  const {user}=useAuth()
  const lawyer=user?.role==='abogado'
  return <Link className="df-cta" to={lawyer?'/dashboard/abogado':'/caso'}>
    {lawyer?'Ir al panel profesional':user?.guest?'Ir a mi consulta':children}
    <ArrowUpRight size={19} aria-hidden="true"/>
  </Link>
}
