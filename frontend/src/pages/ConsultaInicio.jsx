import {available} from './disponibilidad'
import {useRef,useState} from 'react'
import {useNavigate} from 'react-router-dom'
import {ArrowRight} from 'lucide-react'
import {startDraft} from './draft'

export default function ConsultaInicio({value,onChange,closing=false}){
  const input=useRef()
  const [offline,setOffline]=useState(false)
  const navigate=useNavigate()
  const send=e=>{
    e.preventDefault()
    const text=value.trim()
    if(!text){input.current.focus();return}
    navigate('/caso',{state:{draftId:startDraft(text)}})
  }
  return <form className="entry23" onSubmit={send} aria-label={closing?'Continuar al final de la página':'Empezar tu consulta'}>
    <textarea
      ref={input} rows={2} onFocus={()=>available().then(ok=>setOffline(!ok))} spellCheck="true" maxLength={4500} value={value}
      aria-label={closing?'Tu consulta al final de la página':'Tu consulta'} placeholder="Escribe aquí lo que estás viviendo…"
      onChange={e=>onChange(e.target.value)}
      onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&matchMedia('(pointer:fine)').matches)send(e)}}
    />
    {offline&&<span role="status">La orientación en línea no está disponible. Puedes preparar y descargar tu ficha aquí.</span>}
    <div>
      <small>{value.length>=4050? (4500-value.length)+' caracteres disponibles':'Gratis · sin registro'}</small>
      <button type="submit">Empezar <ArrowRight size={18} aria-hidden="true"/></button>
    </div>
  </form>
}
