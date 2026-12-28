import { useRef, type KeyboardEvent } from 'react'
import { frequencies, type Band } from '../audio/engine'
import { useRelative } from './useRelative'
import { tr } from '../language/translate.mjs'

const distance = 200
const scales = {
  filter:{min:-100,max:100,step:1,detent:3,notch:4},
  gain:{min:-12,max:12,step:.1,detent:.4,notch:1}
}

export function Dial({band,id,value,neutral=0,change}:{
  band:Band|'filter'|'gain',id:string,value:number,neutral?:number,change:(v:number)=>void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const filter = band==='filter'
  const scale = filter ? scales.filter : scales.gain
  const {max,step} = scale
  const label = filter ? (value<0?'LP ':'HP ')+Math.abs(value) : (value>0?'+':'')+value+' dB'
  const name = band==='gain' ? tr('Gain') : filter ? tr('Filtru') : 'EQ '+(frequencies[band as Band]>=1000 ? frequencies[band as Band]/1000+' kHz' : frequencies[band as Band]+' Hz')
  const angle = value/max*135
  const drag = useRelative(ref,{value,scale,change,notch:scale.notch,
    travel:(dx,dy)=>(dx-dy)*2*max/distance})
  function key(e:KeyboardEvent) {
    const side = {ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key]
    if (!side) return
    e.preventDefault()
    const next = value+side*(e.shiftKey ? step : 1)
    change(+Math.max(-max,Math.min(max,next)).toFixed(1))
  }
  const help = tr('Trage în sus sau în jos ori folosește rotița. Shift pentru reglaj fin.')+' '+(neutral ?
    tr('Dublu clic pentru valoarea automată, {neutral} dB.',{neutral}) : tr('Dublu clic pentru resetare.'))
  return <div className="knob" data-moved={Math.abs(value-neutral)>=step} ref={ref} {...drag} onDoubleClick={()=>change(neutral)}
    title={(filter?tr('Sub zero reduce înaltele, peste zero reduce basul.')+' ':'')+help}>
    <div className="dial">
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="21" stroke="var(--edge)" pathLength="360"
          strokeDasharray="270 90" transform="rotate(135 24 24)"/>
        <circle cx="24" cy="24" r="21" stroke="currentColor" pathLength="360"
          strokeDasharray={Math.abs(angle)+' 360'} transform={'rotate('+(-90+Math.min(0,angle))+' 24 24)'}/>
      </svg>
      <i style={{transform:'rotate('+angle+'deg)'}}/>
    </div>
    <input type="range" min={-max} max={max} step={step} value={value}
      aria-label={name+' '+id} aria-valuetext={filter && !value?tr('Neutru'):label}
      onKeyDown={key} onChange={e=>change(+e.target.value)}/>
    <output>{filter && !value?'0':label}</output>
  </div>
}
