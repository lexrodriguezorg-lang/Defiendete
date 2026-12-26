import {useEffect,useRef} from 'react'

// A shallow field of light-catching dust, rendered independently from the artwork.
export default function Luz(){
  const ref=useRef()
  useEffect(()=>{
    const canvas=ref.current, parent=canvas.parentElement, ctx=canvas.getContext('2d')
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)')
    if(!ctx)return
    let w=0,h=0,last=0,frame=0,visible=true,aspect=1
    const motes=[],point={x:0,y:0,z:0}
    function seed(p){
      p.x=(Math.random()-.25)*3.5*aspect
      p.y=(Math.random()-.5)*3.2
      p.z=.42+Math.random()*2.6
      p.speed=.022+Math.random()*.054
      p.light=.09+Math.random()*.34
      p.phase=Math.random()*6.28
      p.v=0
      return p
    }
    function fit(){
      const scale=Math.min(window.devicePixelRatio||1,1.5)
      w=canvas.width=Math.round(parent.clientWidth*scale)
      h=canvas.height=Math.round(parent.clientHeight*scale)
      aspect=w/Math.max(h,1)
      motes.length=0
      for(let i=0;i<Math.min(260,w/7);i++)motes.push(seed({}))
    }
    function paint(t){
      frame=requestAnimationFrame(paint)
      if(t-last<32)return
      const dt=Math.min(.064,(t-last)/1000)
      last=t
      ctx.clearRect(0,0,w,h)
      point.z*=Math.exp(-1.4*dt)
      for(const p of motes){
        const x=.47+p.x/(aspect*p.z), y=.5+p.y/p.z
        const d=(x-point.x)**2+(y-point.y)**2
        p.v+=dt*(point.z*Math.exp(-d*22)*(point.y-y)*2.4-1.1*p.v)
        p.phase+=dt*.82
        p.y+=dt*(p.speed*.42+.013*Math.sin(p.phase)-p.v)
        p.x+=dt*(p.speed+.019*Math.cos(p.phase))
        if(p.y>p.z*.56||x>1.04){seed(p);if(Math.random()<.5)p.y=-p.z*.55;else p.x=-p.z*aspect*.25;continue}
        if(x<=.17||y<0||y>1)continue
        const haze=Math.min(4,Math.abs(1.5/p.z-1)*1.4)
        const weight=Math.max(0,1-Math.abs(x-.73)*1.9)
        ctx.globalAlpha=weight*p.light*(.76+Math.sin(p.phase)*.23)/((1+haze)**1.4)
        ctx.fillStyle='#f3fffa'
        ctx.beginPath();ctx.arc(w*x,h*y,.65+haze*2.3,0,Math.PI*2);ctx.fill()
      }
    }
    function motion(e){
      const box=parent.getBoundingClientRect()
      point.x=(e.clientX-box.left)/box.width;point.y=(e.clientY-box.top)/box.height;point.z=.85
    }
    function toggle(){
      cancelAnimationFrame(frame)
      if(visible&&!document.hidden&&!reduced.matches)frame=requestAnimationFrame(paint)
      else ctx.clearRect(0,0,w,h)
    }
    const resize=new ResizeObserver(fit), show=new IntersectionObserver(([e])=>{visible=e.isIntersecting;toggle()})
    resize.observe(parent);show.observe(parent)
    document.addEventListener('visibilitychange',toggle)
    reduced.addEventListener('change',toggle)
    parent.addEventListener('pointermove',motion)
    return ()=>{cancelAnimationFrame(frame);resize.disconnect();show.disconnect();parent.removeEventListener('pointermove',motion);document.removeEventListener('visibilitychange',toggle);reduced.removeEventListener('change',toggle)}
  },[])
  return <canvas aria-hidden="true" className="luz22" ref={ref}/>
}
