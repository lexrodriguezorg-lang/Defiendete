import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {useNavigate} from 'react-router-dom'
import {ArrowRight,MessageCircle,X} from 'lucide-react'
import {startDraft} from './draft'
import {paired} from '../bridge'

// Solo recordamos si ya se vio la invitación. El relato nunca se guarda aquí.
const invitationKey='df_invitation_seen'
function seen(){
  try{return sessionStorage.getItem(invitationKey)==='1'}catch{return false}
}
function markSeen(){
  try{sessionStorage.setItem(invitationKey,'1')}catch{}
}

export default function ConsultaInicio({value,onChange,closing=false,popup=false}){
  const input=useRef()
  const navigate=useNavigate()
  const send=e=>{
    e.preventDefault()
    const text=value.trim()
    if(!text){input.current.focus();return}
    markSeen()
    navigate('/caso',{state:{draftId:startDraft(text)}})
  }
  return <form className="entry23" onSubmit={send} aria-label={popup?'Consulta rápida':closing?'Continuar al final de la página':'Empezar tu consulta'}>
    <textarea
      ref={input} rows={popup?4:2} spellCheck="true" maxLength={4500} value={value}
      aria-label={popup?'Tu mensaje':closing?'Tu consulta al final de la página':'Tu consulta'} placeholder="Escribe aquí lo que estás viviendo…"
      onFocus={markSeen}
      onChange={e=>onChange(e.target.value)}
      onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&matchMedia('(pointer:fine)').matches)send(e)}}
    />
    <div>
      <small>{value.length>=4050? (4500-value.length)+' caracteres disponibles':paired?'IA conectada · Prueba':!popup&&value?'Ficha gratis · IA por invitación':'Gratis · sin registro'}</small>
      <button type="submit">Empezar <ArrowRight size={18} aria-hidden="true"/></button>
    </div>
  </form>
}

// Evita superponer el acceso flotante a un botón o a otro campo de consulta.
function useFreeCorner(launcher){
  useEffect(()=>{
    const el=launcher.current
    const page=el.closest('main')
    let frame=0
    const align=()=>{
      frame=0
      const rect=el.getBoundingClientRect()
      let top=rect.top+(Number(el.dataset.shift)||0)
      const baseline=top
      const actions=page.querySelectorAll('.stage-foot button,.stage-actions > .df-cta,.steps23 button,.study-control button,.pros23 a,.entry23')
      for(const control of Array.from(actions).reverse()){
        if(el.contains(control))continue
        const r=control.getBoundingClientRect()
        if(!r.width||r.right+8<=rect.left||r.left>=rect.right)continue
        if(r.bottom+8>top&&r.top-8<top+rect.height)top=r.top-rect.height-8
      }
      const shift=Math.max(0,Math.round(baseline-Math.max(4,top)))
      if(shift!==Number(el.dataset.shift||0)){
        el.dataset.shift=shift
        el.style.setProperty('--shift',shift+'px')
      }
    }
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(align)}
    const resize=new ResizeObserver(schedule)
    resize.observe(page)
    window.addEventListener('resize',schedule)
    window.addEventListener('scroll',schedule,{passive:true})
    return ()=>{
      resize.disconnect()
      window.removeEventListener('resize',schedule)
      window.removeEventListener('scroll',schedule)
      cancelAnimationFrame(frame)
    }
  },[launcher])
}

export function ChatLauncher({value,onChange,invite,chat,open,isOpen,close}){
  const [greeting,show]=useState(false)
  const launcher=useRef(null)
  useFreeCorner(launcher)
  const dismiss=()=>{markSeen();show(false)}
  useEffect(()=>{
    if(!invite||value||isOpen||seen()){show(false);return}
    let hide
    const cancel=()=>show(false)
    const onFocus=e=>{if(e.target.matches('.entry23 textarea'))cancel()}
    const timer=setTimeout(()=>{
      if(seen()||document.hidden||window.scrollY>12||document.querySelector('.df-mast[data-menu=true]'))return
      markSeen()
      show(true)
      hide=setTimeout(cancel,11000)
      window.addEventListener('scroll',cancel,{once:true,passive:true})
      document.addEventListener('focusin',onFocus)
    },8500)
    return ()=>{
      clearTimeout(timer)
      clearTimeout(hide)
      window.removeEventListener('scroll',cancel)
      document.removeEventListener('focusin',onFocus)
    }
  },[invite,value,isOpen])
  useLayoutEffect(()=>{
    if(!isOpen)return
    const box=chat.current
    box.showModal()
    box.querySelector('textarea').focus({preventScroll:true})
    const previous=document.body.style.overflow
    document.body.style.overflow='hidden'
    const vv=window.visualViewport
    function fit(){
      box.style.setProperty('--visible-height',(vv?.height||innerHeight)+'px')
      box.style.setProperty('--keyboard',Math.max(0,innerHeight-(vv?.height||innerHeight)-(vv?.offsetTop||0))+'px')
    }
    fit()
    vv?.addEventListener('resize',fit)
    vv?.addEventListener('scroll',fit)
    return ()=>{
      document.body.style.overflow=previous
      vv?.removeEventListener('resize',fit)
      vv?.removeEventListener('scroll',fit)
    }
  },[isOpen,chat])
  return <>
    <div ref={launcher} className="talk24">
      {greeting&&<div className="hello24" role="status">
        <button type="button" onClick={open}>Hola, soy tu asistente. ¿Qué pasó?</button>
        <button type="button" aria-label="Descartar saludo" onClick={dismiss}><X size={15}/></button>
      </div>}
      <button type="button" className="bubble24" aria-label="Abrir chat" aria-haspopup="dialog" aria-controls="chat24" onClick={open}>
        <MessageCircle size={25} aria-hidden="true" strokeWidth={1.9}/>
      </button>
    </div>
    <dialog id="chat24" className="dialog24" ref={chat} onClose={close} aria-labelledby="chat-title" onClick={e=>{if(e.target===chat.current)chat.current.close()}}>
      <div className="panel24">
        <button className="exit24" type="button" aria-label="Cerrar chat" onClick={()=>chat.current.close()}><X size={21}/></button>
        <div className="tag22"><span/>Orientación inicial</div>
        <h2 id="chat-title">¿Qué te pasó?</h2>
        <p>{paired?'Cuéntame qué te preocupa y qué quieres resolver. Para esta prueba, omite nombres y datos personales.':'Puedes ordenar tu relato y descargar una ficha gratis. Para conversar con la IA, abre tu invitación de prueba.'}</p>
        {isOpen&&<ConsultaInicio value={value} onChange={onChange} popup/>}
      </div>
    </dialog>
  </>
}
