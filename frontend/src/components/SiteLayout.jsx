import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { ArrowUpRight, Menu, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import Logo from './ui/Logo'
import '../styles/public.css'

const links = [
  ['/de-que-se-trata', 'Cómo funciona'],
  ['/precios', 'Servicios'],
  ['/preguntas-frecuentes', 'Preguntas'],
  ['/abogados', 'Para abogados'],
]

export default function SiteLayout({ children }) {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const trigger = useRef(null)
  useEffect(() => { setOpen(false) }, [pathname])

  const destination = user ? user.guest ? '/caso' : '/dashboard' : '/login'
  const label = user ? user.guest ? 'Mi consulta' : 'Mi espacio' : 'Ingresar'
  const close = () => setOpen(false)
  const escape = event => {
    if (event.key === 'Escape' && open) {
      close()
      trigger.current?.focus()
    }
  }

  return <div className="df-site">
    <header className="df-mast" onKeyDown={escape}
      onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) close() }}>
      <div className="df-width df-mast-inner">
        <Link to="/" className="df-signature" aria-label="Defiéndete, inicio" onClick={close}>
          <Logo size={42} />
        </Link>
        <button type="button" className="df-toggle" ref={trigger} aria-label={open ? 'Cerrar menú' : 'Abrir menú'}
          aria-controls="df-primary" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X/> : <Menu/>}
        </button>
        <nav id="df-primary" className="df-main-links" data-open={open} aria-label="Navegación principal">
          {links.map(([to, title]) => <NavLink key={to} to={to} onClick={close}>{title}</NavLink>)}
        </nav>
        <Link to={destination} className="df-access" onClick={close}>
          {label}<ArrowUpRight size={17} aria-hidden="true"/>
        </Link>
      </div>
    </header>

    {children}

    <footer className="df-footer">
      <div className="df-width df-footer-inner">
        <Link to="/" className="df-signature" aria-label="Defiéndete, inicio"
          onClick={() => window.scrollTo(0, 0)}><Logo size={37}/></Link>
        <nav aria-label="Pie de página">
          {links.map(([to, title]) => <Link key={to} to={to} onClick={() => window.scrollTo(0, 0)}>{title}</Link>)}
        </nav>
        <small>© {new Date().getFullYear()} Defiéndete · Colombia</small>
      </div>
    </footer>
  </div>
}

export function ConsultationLink({ children = 'Iniciar consulta' }) {
  const { user } = useAuth()
  const lawyer = user?.role === 'abogado'
  return <Link className="df-cta" to={lawyer ? '/dashboard/abogado' : '/caso?actuacion='}>
    {lawyer ? 'Ir al panel profesional' : user?.guest ? 'Ir a mi consulta' : children}
    <ArrowUpRight size={19} aria-hidden="true"/>
  </Link>
}
