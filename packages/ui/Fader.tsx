import { useRef } from 'react'
import { coarse } from './coarse'
import { useRelative } from './useRelative'

// The thumb length along the track, as in mixer.css and touchDeck.css.
const thumb = {across:coarse() ? 44 : 34,upright:23}

// The thumb follows the pointer from any grip point, so a click on the track does not jump.
export function Fader({value,min,max,step,label,upright=false,neutral,grip=thumb.across,change,grab}:{
  value:number,min:number,max:number,step:number,label:string,
  upright?:boolean,neutral?:number,grip?:number,change:(value:number)=>void,grab?:()=>void
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const drag = useRelative(ref,{value,scale:{min,max,step},change,overrun:true,
    travel(dx,dy) {
      const {clientWidth=0,clientHeight=0} = ref.current??{}
      const length = upright ? clientHeight-thumb.upright : clientWidth-grip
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
