import { useRef } from 'react'
import { useRelative } from './useRelative'

// Matches the thumb length along the track in mixer.css.
const thumb = {across:34,upright:23}

// The thumb follows the pointer from any grip point, so a click on the track does not jump.
export function Fader({value,min,max,step,label,upright=false,neutral,change,grab}:{
  value:number,min:number,max:number,step:number,label:string,
  upright?:boolean,neutral?:number,change:(value:number)=>void,grab?:()=>void
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const drag = useRelative(ref,{value,scale:{min,max,step},change,overrun:true,
    travel(dx,dy) {
      const {clientWidth=0,clientHeight=0} = ref.current??{}
      const length = upright ? clientHeight-thumb.upright : clientWidth-thumb.across
      return length>0 ? (upright?-dy:dx)*(max-min)/length : 0
    }})
  return <span className="slide" ref={ref} {...drag}
    onPointerDown={e=>{
      grab?.()
      drag.onPointerDown(e)
    }}
    onDoubleClick={()=>{if (neutral!==undefined) change(neutral)}}>
    <input type="range" className={upright?'fader':undefined} aria-label={label}
      {...{min,max,step,value}} onChange={e=>change(+e.target.value)}/>
  </span>
}
