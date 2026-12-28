import { useKeys } from '../keyboard/useKeys'
import { shortcut } from '../keyboard/layout'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronDown, ChevronUp, Power, RotateCcw } from 'lucide-react'
import { defaults, names, parameter, type Effect, type Settings } from '../audio/fxSettings'
import type { Engine } from '../audio/engine'
import type { Track } from '../sources/local'
import { useControl, useLights } from '../midi/useControl'
import { tr, word } from '../language/translate.mjs'
import './fx.css'

type Props = {
  fx:Engine['channels'][number]['fx']
  track?:Track
  id:string
  bpm?:number
  children:ReactNode
}
const fractions = ['¼','½','¾','1','1½','2']
const titles = {Echo:word('Bătăi'),Delay:word('Întârziere'),Reverb:word('Ton'),Flanger:word('Viteză')}

export function FxStage({fx,id,bpm,track,children}:Props) {
  const [open,expand] = useState(false)
  const [kind,select] = useState<Effect>('Echo')
  const [active,power] = useState<Effect[]>([])
  const enabled = active.includes(kind)
  function toggle(name:Effect) {
    select(name)
    power(old=>old.includes(name)?old.filter(item=>item!==name):[...old,name])
  }
  const layout = useKeys(id,action=>{
    const name = names.find(item=>item===action)
    if (!track || !name) return false
    toggle(name)
    return true
  })
  const [settings,save] = useState(defaults)
  const {mix,control} = settings[kind]
  const param = parameter(kind,control,bpm)
  function change(values:Partial<Settings>) {
    save(old=>({...old,[kind]:{...old[kind],...values}}))
  }
  useControl(id+'fxMix',{value:mix,min:0,max:100,step:1,change:value=>change({mix:value})})
  useLights(id,Object.fromEntries(names.map(name=>[name,active.includes(name)])))
  const source = useRef(track)
  useLayoutEffect(()=>{
    if (source.current!==track) {
      source.current = track
      power([])
      return
    }
    for (const name of names) {
      const value = settings[name]
      fx.apply(name,active.includes(name),value.mix,parameter(name,value.control,bpm).value)
    }
  },[fx,active,settings,bpm,track])
  const action = enabled ? tr('Oprește {kind} pe {id}',{kind,id}) : tr('Pornește {kind} pe {id}',{kind,id})
  return <>
    <div className="stage">
      {open ? <div className="fxPanel" role="group" aria-label={tr('Efecte deck {id}',{id})}>
        <div className="fxHeading">
          <strong>FX · {id}</strong>
          <small>{enabled && mix>0 ? tr('ACTIV') : 'BYPASS'}</small>
          <button title={tr('Restabilește reglajele efectului')} onClick={()=>change(defaults[kind])}>
            <RotateCcw size={14}/>
          </button>
        </div>
        <div className="fxTypes">
          {names.map(name=><button key={name} aria-pressed={kind===name}
            data-on={active.includes(name)} title={[name,shortcut(layout,id+name)].filter(Boolean).join(' · ')}
            onClick={()=>select(name)}>{name}</button>)}
        </div>
        <div className="fxValue">
          <strong>{tr(titles[kind])}</strong>
          {kind==='Echo' && <small>{bpm ? bpm.toFixed(1)+' BPM' : tr('120 BPM implicit')}</small>}
          <output>{param.text}</output>
        </div>
        {kind==='Echo' ? <div className="fxSteps">
          {fractions.map((label,i)=><button key={label} aria-pressed={i===control}
            onClick={()=>change({control:i})}>{label}</button>)}
        </div> : <label className="fxSlider">
          <input type="range" min={param.min} max={param.max} step={param.step}
            value={control} aria-label={tr(titles[kind])+' '+id} aria-valuetext={param.text}
            onDoubleClick={()=>change({control:defaults[kind].control})}
            onChange={e=>change({control:+e.target.value})}/>
        </label>}
      </div> : children}
    </div>
    <div className="fxStrip">
      <button disabled={!track} aria-label={action} title={action} aria-pressed={enabled}
        onClick={()=>toggle(kind)}><Power size={14}/></button>
      <button className="fxSelect" aria-expanded={open} onClick={()=>expand(!open)}
        title={active.length?tr('Pornite · {active}',{active:active.join(', ')}):tr('Panou de efecte')}>
        {active.length?'FX '+active.length:'FX'} · {kind} {open?<ChevronDown size={13}/>:<ChevronUp size={13}/>}
      </button>
      <label>{tr('MIX')}
        <input type="range" min={0} max={100} value={mix} aria-label={tr('Mix efect {id}',{id})}
          onChange={e=>change({mix:+e.target.value})}
          onDoubleClick={()=>change({mix:defaults[kind].mix})}/>
        <output>{mix}%</output>
      </label>
    </div>
  </>
}
