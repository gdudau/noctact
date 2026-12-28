import { Keymap } from '../keyboard/useKeys'
import { shortcut } from '../keyboard/layout'
import { useContext, useState, useRef, useEffect } from 'react'
import { frequencies, type Band, type Engine } from '../audio/engine'
import type { Gains } from './useGain'
import { Headphones } from 'lucide-react'
import type { Outputs } from './useOutputs'
import { useLevel } from '../session/useLevel'
import { Cross } from './Cross'
import { Dial } from './Dial'
import { Fader } from './Fader'
import { useControl, useLights } from '../midi/useControl'
import { tr } from '../language/translate.mjs'

function Meter({node}: {node: AnalyserNode}) {
  const bar = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const samples = new Float32Array(node.fftSize)
    let peak = 0
    const timer = setInterval(() => {
      node.getFloatTimeDomainData(samples)
      peak *= .88
      for (const sample of samples) peak = Math.max(peak, Math.abs(sample))
      const percent = Math.min(100, Math.max(0, 100 + 50 * Math.log10(peak)))
      if (bar.current) bar.current.style.height = (100 - percent)+'%'
    }, 40)
    return () => clearInterval(timer)
  }, [node])
  return <div className="meter"><div ref={bar}/></div>
}

function Volume({id,change}:{id:'A'|'B',change:(value:number)=>void}) {
  const [value,move] = useLevel(id,next=>change(next/100))
  useControl(id+'volume',{value,min:0,max:100,step:1,change:move})
  return <Fader upright min={0} max={100} step={1} value={value} label={tr('Volum {id}',{id})} change={move}/>
}

function Tone({band,id,change}:{band:Band|'filter',id:string,change:(value:number)=>void}) {
  const [value,set] = useState(0)
  function turn(next:number) {
    set(next)
    change(next)
  }
  useControl(id+band,{value,...(band==='filter' ? {min:-100,max:100,step:1} : {min:-12,max:12,step:.1}),change:turn})
  return <Dial {...{band,id,value}} change={turn}/>
}

function Gain({id,index,gains}:{id:string,index:number,gains:Gains}) {
  const value = gains.values[index]
  const change = (next:number)=>gains.adjust(index,next)
  useControl(id+'gain',{value,min:-12,max:12,step:.1,change})
  return <Dial band="gain" {...{id,value,change}} neutral={gains.neutral[index]}/>
}

export function Mixer({engine,gains,outputs,listen,step=5}: {
  engine:Engine,gains:Gains,step?:number,
  outputs:Pick<Outputs,'state'|'listening'>,listen:(index:number)=>void
}) {
  const layout = useContext(Keymap)
  useLights('',{Apfl:!!outputs.listening[0],Bpfl:!!outputs.listening[1]})
  return <section className="mixer"  aria-label="Mixer">
    <div className="eq">
      <div className="dialRow gain">
        {['A','B'].map((id,i)=><div className={id.toLowerCase()} key={id}>
          <button className="listen" aria-pressed={outputs.listening[i]} aria-label={tr('Preascultă {id} în căști',{id})}
            title={outputs.state==='on' ? [tr('Preascultă {id} în căști',{id}),shortcut(layout,id+'pfl')].filter(Boolean).join(' · ') :
              tr('Alege ieșirea pentru căști')} onClick={()=>listen(i)}><Headphones size={15}/></button>
          <Gain id={id} index={i} gains={gains}/>
        </div>)}
        <strong>GAIN</strong>
      </div>
      {(['high','upper','mid','lower','low','filter'] as const).map(band=>
        <div className="dialRow" key={band}>
          {engine.channels.map(({eq,sweep},index)=>
            <div className={index?'b':'a'} key={index}>
              <Tone band={band} id={index?'B':'A'}
                change={band==='filter'?sweep:v=>engine.adjust(eq[band].gain,v)}/>
            </div>)}
          <strong>{band==='filter'?'FILTER':frequencies[band]>=1000 ?
            frequencies[band]/1000+' kHz' : frequencies[band]+' Hz'}</strong>
        </div>)}
    </div>
    <div className="levels">
      {engine.channels.map(({volume},i)=>
        <div key={i} className={'channel '+(i?'b':'a')}>
          <Volume id={i?'B':'A'} change={value=>engine.adjust(volume.gain,value)}/>
        </div>)}
      <div className="meters">
        <Meter node={engine.channels[0].meter}/>
        <div className="scale" aria-hidden="true"><b>0</b><b>−6</b><b>−12</b><b>−18</b></div>
        <Meter node={engine.channels[1].meter}/>
      </div>
    </div>
    <Cross engine={engine} step={step}/>
  </section>
}
