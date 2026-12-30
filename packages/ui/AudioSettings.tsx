import { useEffect, useState } from 'react'
import { Volume2 } from 'lucide-react'
import { chime } from '../audio/cue'
import type { Device } from './outputs'
import type { Outputs } from './useOutputs'
import { tr } from '../language/translate.mjs'
import { OutputProbe } from './OutputProbe'
import './audio.css'

function Output({title,hint,value,empty,devices,taken,choose}:{
  title:string,hint:string,value?:Device,empty:string,devices:Device[],taken?:Device,choose:(device?:Device)=>void
}) {
  const [busy,wait] = useState(false)
  const [error,warn] = useState(false)
  const present = devices.some(item=>item.id===value?.id)
  function test() {
    wait(true)
    warn(false)
    chime(value?.id??'').catch(()=>warn(true)).finally(()=>wait(false))
  }
  return <div className="output">
    <label><span>{title}<small>{hint}</small></span>
      <select value={value?.id??''} onChange={e=>choose(devices.find(item=>item.id===e.target.value))}>
        <option value="">{empty}</option>
        {value && !present && <option value={value.id}>{value.label+' '+tr('(deconectat)')}</option>}
        {devices.map(item=><option key={item.id} value={item.id} disabled={item.id===taken?.id}>
          {item.label}{item.id===taken?.id?' '+tr('(folosit deja)'):''}</option>)}
      </select>
    </label>
    <button disabled={busy || (value ? !present : title==='Căști')} onClick={test}
      title={tr('Redă două note scurte pe ieșirea pentru {title}',{title:title.toLowerCase()})}><Volume2 size={15}/>{busy?tr('Redă…'):tr('Probă')}</button>
    {error && <p role="alert">{tr('Ieșirea nu a pornit. Verifică dispozitivul.')}</p>}
  </div>
}

export function AudioSettings({outputs:o,open}:{outputs:Outputs,open:boolean}) {
  const {setup,devices,refresh} = o
  useEffect(()=>{void refresh()},[refresh])
  const trial = window.deckforge?.outputs
  // The notes stop when the window is closed.
  if (trial) return open && <OutputProbe trial={trial}/>
  if (!devices) return <p>{tr('Caut ieșirile audio…')}</p>
  if (!devices.length) return <p>{tr('Alegerea ieșirilor este disponibilă în aplicația desktop Electron, cu cel puțin un dispozitiv audio.')}</p>
  return <div className="outputs">
    <Output title={tr('Boxe')} hint={tr('Mixul final, pentru public.')} empty={tr('Implicită în sistem')} devices={devices}
      value={setup.main} taken={setup.cue} choose={main=>o.change({main})}/>
    {o.lost && <p role="alert">{tr('{label} nu mai este conectat. Mixul folosește ieșirea implicită.',{label:setup.main?.label})}</p>}
    {o.failed && <p role="alert">{tr('Ieșirea pentru boxe nu a pornit. Alege alt dispozitiv.')}</p>}
    <Output title={tr('Căști')} hint={tr('Piesele alese cu butonul pentru căști din mixer.')} empty={tr('Oprite')} devices={devices}
      value={setup.cue} taken={setup.main} choose={cue=>o.change({cue})}/>
    {o.state==='missing' && <p role="alert">{tr('{label} nu mai este conectat. Preascultarea revine când îl reconectezi.',{label:setup.cue?.label})}</p>}
    {o.state==='error' && <p role="alert">{tr('Ieșirea pentru căști nu a pornit. Verifică dispozitivul sau alege altul.')}</p>}
    {o.state==='same' && <p role="alert">{tr('Boxele și căștile au aceeași ieșire. Alege dispozitive diferite.')}</p>}
    {setup.cue && !setup.main && <p>{tr('Alege explicit și ieșirea pentru boxe. Altfel mixul urmează setarea sistemului, care poate indica aceleași căști.')}</p>}
    <p>{tr('Lista se actualizează singură când conectezi un dispozitiv. Alegerile se salvează pe acest calculator.')}</p>
  </div>
}
