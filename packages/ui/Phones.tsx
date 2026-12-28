import { Headphones } from 'lucide-react'
import type { Outputs } from './useOutputs'
import { useControl } from '../midi/useControl'
import { tr } from '../language/translate.mjs'

// Shown only when headphones are configured, so the header stays short otherwise.
export function Phones({outputs:o,configure}:{outputs:Outputs,configure:()=>void}) {
  const {blend,level} = o.setup
  useControl('Mblend',{value:blend,min:0,max:1,step:.01,change:value=>o.change({blend:value})})
  useControl('Mphones',{value:level,min:0,max:1,step:.01,change:value=>o.change({level:value})})
  if (o.state==='off') return null
  if (o.state!=='on') return <button className="phonesLost" onClick={configure}
    title={tr('Căști indisponibile')+' · '+tr('Deschide Setări → Audio')}><Headphones size={16}/><span>{tr('Căști indisponibile')}</span></button>
  return <div className="phones" role="group" aria-label={tr('Căști')}>
    <Headphones size={17} aria-hidden="true"/>
    <label title={tr('Stânga: piesele alese pentru preascultare. Dreapta: mixul final. Dublu clic pentru preascultare.')}>{tr('CUE')}
      <input type="range" min={0} max={100} value={Math.round(blend*100)} aria-label={tr('Raport cue și master în căști')}
        onChange={e=>o.change({blend:+e.target.value/100})} onDoubleClick={()=>o.change({blend:0})}/>{tr('MIX')}</label>
    <label title={tr('Volumul căștilor')}>{tr('VOL')}
      <input type="range" min={0} max={100} value={Math.round(level*100)} aria-label={tr('Volum căști')}
        onChange={e=>o.change({level:+e.target.value/100})}/></label>
  </div>
}
