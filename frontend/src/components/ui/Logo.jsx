import "../../styles/marca.css"
import marca from '../../assets/logo.png'

export default function Logo({size=40,className=''}) {
  return <span className={'logo-wrap '+className} style={{display:'inline-flex',flexShrink:0,width:size*600/166,maxWidth:'100%'}}>
    <img alt="Defiéndete" src={marca} width="600" height="166" style={{display:'block',width:'100%',height:'auto'}}/>
  </span>
}
