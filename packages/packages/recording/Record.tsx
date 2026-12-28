import { Circle, Square } from 'lucide-react'
import type { Engine } from '../audio/engine'
import { tr } from '../language/translate.mjs'
import { clock } from './clock'
import type { Taping } from './format'
import { useRecording } from './useRecording'
import './record.css'

export function Record({engine,taping,say,warn}:{engine:Engine,taping:Taping,say:(text:string)=>void,warn:(text:string)=>void}) {
  const {available,phase,seconds,toggle} = useRecording(engine,taping,say,warn)
  if (!available) return null
  const on = phase==='on'
  return <button className="record" aria-pressed={on} disabled={phase==='busy'} onClick={toggle}
    aria-label={on ? tr('Oprește înregistrarea mixului') : tr('Înregistrează mixul')}
    title={on ? tr('Oprește înregistrarea mixului') : tr('Înregistrează mixul final în Muzică/NOCTACT, fără preascultarea din căști')}>
    {on ? <Square size={12} fill="currentColor"/> : <Circle size={12} fill="currentColor"/>}
    <span>{on ? clock(seconds) : 'REC'}</span>
  </button>
}
