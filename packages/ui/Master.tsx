import { useEffect, useRef, useState } from 'react'
import { Volume2 } from 'lucide-react'
import type { Engine } from '../audio/engine'
import { threshold } from '../audio/limiter'
import { useControl } from '../midi/useControl'
import { useLevel } from '../session/useLevel'
import { tr } from '../language/translate.mjs'
import './master.css'

const limit = 10**(threshold/20)

// The meter reads the signal before the limiter, so overload stays visible.
export function Master({engine}:{engine:Engine}) {
  const bar = useRef<HTMLDivElement>(null)
  const [hot,warn] = useState(false)
  const [volume,change] = useLevel('master',value=>engine.adjust(engine.master.gain,value/100))
  useControl('Mmaster',{value:volume,min:0,max:100,step:1,change})
  useEffect(()=>{
    const node = engine.meter
    const samples = new Float32Array(node.fftSize)
    let peak = 0, until = 0
    const timer = setInterval(()=>{
      node.getFloatTimeDomainData(samples)
      peak *= .88
      for (const sample of samples) peak = Math.max(peak,Math.abs(sample))
      const now = performance.now()
      if (peak>=limit) until = now+1200
      warn(now<until)
      const percent = Math.min(100,Math.max(0,100+50*Math.log10(peak)))
      if (bar.current) bar.current.style.width = (100-percent)+'%'
    },40)
    return ()=>clearInterval(timer)
  },[engine])
  return <div className="master">
    <label><Volume2 size={17}/>{' '}{tr('MASTER')}
      <input type="range" min={0} max={100} value={volume} aria-label={tr('Volum master')}
        onChange={e=>change(+e.target.value)}/>
    </label>
    <div className="masterLevel" aria-hidden="true"><div ref={bar}/></div>
    <b className="limit" data-hot={hot}
      title={tr('Se aprinde când limitatorul reduce vârfurile. Coboară volumul sau EQ-ul.')}>{tr('LIMIT')}</b>
  </div>
}
