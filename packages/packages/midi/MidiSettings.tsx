import { useEffect, useState, useSyncExternalStore } from 'react'
import { describe } from './message'
import { usual } from './lights'
import { allowed, isJog, modes, usualTicks, validTicks, type Mode } from './mapping'
import type { Midi, Signal } from './service'
import { sections as builtin, type Target } from './targets'
import { useCommands } from '../extension-client/commands'
import { plural, tr, word } from '../language/translate.mjs'
import './midi.css'

const prompts = {
  trigger:word('Apasă butonul sau padul…'),
  hold:word('Atinge partea de sus a jogului…'),
  value:word('Mișcă faderul sau potențiometrul…'),
  turn:word('Rotește în ambele sensuri…')
}

function Monitor({midi}:{midi:Midi}) {
  const [signal,show] = useState<Signal>()
  useEffect(()=>midi.watch(show),[midi])
  return <p className="signal" role="status">{signal ? <>
    <b>{signal.device}</b> {tr('{control} · valoare {value}',{control:describe(signal.message.id),value:signal.message.value})}
    {signal.outcome==='waiting' && <em>{' '}{tr('· așteaptă să treacă prin poziția din aplicație')}</em>}
  </> : tr('Mișcă ceva pe controler ca să verifici semnalul.')}</p>
}

function Row({midi,device,item,online}:{midi:Midi,device:string,item:Target,online:boolean}) {
  const {maps,learning,heard} = useSyncExternalStore(midi.subscribe,midi.snapshot,midi.snapshot)
  const [control,binding] = Object.entries(maps[device]??{}).find(([,b])=>b.target===item.id)??[]
  const active = learning===item.id
  const choices = control ? allowed(item.kind,control) : []
  return <li data-learning={active}>
    <span>{tr(item.name)}</span>
    <span className="bound">{active ? heard ? tr('Continuă…') : tr(prompts[item.kind]) : control ? describe(control) : '—'}</span>
    <span className="tuning">{!active && control && binding && binding.mode!=='button' && <>
      {choices.length>1 && <select aria-label={tr('Tip de semnal pentru {name}',{name:tr(item.name)})} value={binding.mode}
        onChange={e=>midi.change(device,control,{mode:e.target.value as Mode})}>
        {choices.map(mode=><option key={mode} value={mode}>{tr(modes[mode as keyof typeof modes])}</option>)}
      </select>}
      <label><input type="checkbox" checked={!!binding.invert}
        onChange={e=>midi.change(device,control,{invert:e.target.checked})}/>{tr('Invers')}</label>
      {isJog(item.id) && <label title={tr('Dacă platanul de pe ecran se rotește mai mult decât jogul, mărește valoarea.')}>{tr('Pași pe tură')}
        <input type="number" min={16} max={16384} key={binding.ticks} defaultValue={binding.ticks??usualTicks} onBlur={e=>{
          const ticks = e.target.valueAsNumber
          if (validTicks(ticks)) midi.change(device,control,{ticks})
          else e.target.value = String(binding.ticks??usualTicks)
        }}/></label>}
    </>}</span>
    <button disabled={!online} aria-pressed={active}
      aria-label={active?tr('Anulează învățarea pentru {name}',{name:tr(item.name)}):tr('Învață {name}',{name:tr(item.name)})}
      onClick={()=>active ? midi.cancel() : midi.learn(device,item.id)}>{active?tr('Anulează'):tr('Învață')}</button>
    <button disabled={!control || active} aria-label={tr('Șterge legătura pentru {name}',{name:tr(item.name)})}
      onClick={()=>midi.remove(device,item.id)}>{tr('Șterge')}</button>
  </li>
}

export function MidiSettings({midi}:{midi:Midi}) {
  const {state,devices,maps,lights,notice,unsaved,learning} = useSyncExternalStore(midi.subscribe,midi.snapshot,midi.snapshot)
  const extra = useCommands()
  const sections = [...builtin,{id:extra.id,name:extra.name,
    targets:extra.items.map(([id,name]):Target=>({id:extra.id+id,name,kind:'trigger'}))}]
  const [chosen,choose] = useState('')
  const [side,setSide] = useState('M')
  const [sure,ask] = useState(false)
  useEffect(()=>{
    void midi.start()
    return ()=>midi.cancel()
  },[midi])
  const names = [...new Set([...devices,...Object.keys(maps)])]
  const device = names.includes(chosen) ? chosen : names[0]
  const online = devices.includes(device)
  function pick(name:string) {
    midi.cancel()
    ask(false)
    choose(name)
  }
  if (state==='unsupported') return <p>{tr('MIDI este disponibil în aplicația desktop Electron, în Chrome și în Edge.')}</p>
  if (state==='denied') return <p role="alert">{tr('Accesul la MIDI a fost refuzat sau sistemul MIDI nu răspunde.')}{' '}
    <button onClick={()=>void midi.start()}>{tr('Încearcă din nou')}</button></p>
  if (state!=='ready') return <p>{tr('Caut controlerele MIDI…')}</p>
  if (!device) return <p>{tr('Niciun controler MIDI conectat. Conectează-l prin USB și apare aici automat.')}</p>
  const lamp = lights[device]??usual
  const count = Object.keys(maps[device]??{}).length
  const section = sections.find(({id})=>id===side)!
  return <div className="midi" onKeyDown={e=>{
    if (e.key!=='Escape' || !learning) return
    e.preventDefault()
    midi.cancel()
  }}>
    <div className="settingLine">
      <label>{tr('Controler')}<select value={device} onChange={e=>pick(e.target.value)}>
        {names.map(name=><option key={name} value={name}>{name}{devices.includes(name)?'':' '+tr('(deconectat)')}</option>)}
      </select></label>
      <label title={tr('Butoanele legate arată starea din aplicație, dacă aprind LED-ul la mesajul pe care îl trimit.')}><input type="checkbox"
        checked={lamp.on} onChange={e=>midi.setLight(device,{on:e.target.checked})}/>{tr('Aprinde LED-urile')}</label>
      {lamp.on && <label title={tr('La unele controlere numărul alege culoarea, la altele intensitatea.')}>{tr('Culoare sau intensitate')}
        <input type="number" min={1} max={127} key={device} defaultValue={lamp.value} onChange={e=>{
          const value = e.target.valueAsNumber
          if (value>=1 && value<=127) midi.setLight(device,{value:Math.trunc(value)})
        }}/></label>}
      {count>0 && (sure ? <span className="confirm">{plural(count,'Ștergi legătura?','Ștergi toate cele {count} legături?','Ștergi toate cele {count} de legături?')}
        <button onClick={()=>{midi.remove(device); ask(false)}}>{tr('Da, șterge')}</button>
        <button onClick={()=>ask(false)}>{tr('Nu')}</button></span> :
        <button onClick={()=>ask(true)}>{tr('Șterge maparea')}</button>)}
    </div>
    {online ? <Monitor midi={midi}/> : <p>{tr('Controlerul nu este conectat. Maparea lui se păstrează.')}</p>}
    {notice && <p role="status">{notice}</p>}
    {unsaved && <p role="alert">{tr('Maparea nu a putut fi salvată și se pierde la închidere. Verifică spațiul disponibil.')}</p>}
    <div className="midiTabs" role="group" aria-label={tr('Grup de comenzi')}>
      {sections.map(({id,name})=><button key={id} aria-pressed={side===id} onClick={()=>{
        midi.cancel()
        setSide(id)
      }}>{tr(name)}</button>)}
    </div>
    <ul>{section.targets.map(item=><Row key={item.id} {...{midi,device,item,online}}/>)}</ul>
    {!section.targets.length && <p>{tr('Activează o extensie cu comenzi din Setări → Extensii.')}</p>}
    <p>{tr('Un fader sau un potențiometru preia comanda abia când trece prin poziția din aplicație, ca sunetul să nu sară.')}</p>
  </div>
}
