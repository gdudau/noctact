import { Undo2, X } from 'lucide-react'
import type { Back } from './useBack'
import { tr } from '../language/translate.mjs'

const stamp = (time:number)=>Math.floor(time/60)+':'+String(Math.floor(time%60)).padStart(2,'0')

export function Return({back,go,drop,hint}:{back?:Back,go:()=>void,drop:()=>void,hint:(text:string,action:string)=>string}) {
  if (!back) return null
  const values = {time:stamp(back.time)}
  const text = back.kind==='cue' ? tr('CUE înapoi la {time}',values) : tr('Înapoi la {time}',values)
  return <div className="back" role="status">
    <button onClick={go} title={hint(text,'back')}><Undo2 size={15}/>{text}</button>
    <button aria-label={tr('Închide mesajul')} onClick={drop}><X size={13}/></button>
  </div>
}
