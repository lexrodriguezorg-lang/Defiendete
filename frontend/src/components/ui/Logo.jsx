import marca from '../../assets/logo.png'

export default function Logo({size=40,showText=true,variant='full',className=''}) {
  const icon=variant==='icon'||!showText
  const height=icon?size*1.46:size
  return <div className={'logo-wrap '+className}
    style={{display:'inline-flex',overflow:'hidden',flexShrink:0,width:icon?size:height*600/166,height:size}}>
    <img alt="Defiéndete" src={marca} style={{width:'auto',maxWidth:'none',height,display:'block'}}/>
  </div>
}
