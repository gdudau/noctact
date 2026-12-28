import { Check, Headphones, Settings2 } from 'lucide-react'
import { Popup } from '../library/Popup'
import type { Outputs } from './useOutputs'
import { tr } from '../language/translate.mjs'

// The output for the headphones is chosen next to their button, without covering the decks.
export function PhonePicker({outputs:o,index,configure,close}:{outputs:Outputs,index:number,configure:()=>void,close:()=>void}) {
  const {devices=[],setup:{main,cue}} = o
  const button = document.querySelector(index ? '.gain>.b .listen' : '.gain>.a .listen')
  if (!button) return null
  return <Popup at={button.getBoundingClientRect()} step="menu" label={tr('Ieșirea pentru căști')} close={close}>{hide=><>
    <small>{o.state==='off' ? tr('Unde sunt căștile?') : tr('Căști indisponibile')}</small>
    {devices.map(item=><button key={item.id} role="menuitem" disabled={item.id===main?.id}
      title={item.id===main?.id ? tr('Folosită de boxe') : item.label} onClick={()=>{
        hide()
        o.change({cue:item})
        if (!o.listening[index]) o.listen(index)
      }}>{item.id===cue?.id ? <Check size={14}/> : <Headphones size={14}/>}<span>{item.label}</span></button>)}
    {!devices.length && <p>{tr('Nu văd nicio ieșire audio. Conectează căștile, apoi încearcă din nou.')}</p>}
    <hr/>
    <button role="menuitem" onClick={()=>{
      hide()
      configure()
    }}><Settings2 size={14}/><span>{tr('Toate setările audio…')}</span></button>
  </>}</Popup>
}
