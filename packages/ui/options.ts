import { useCallback, useRef, useState } from 'react'
import { shapes, type Picking } from '../advisor/pick.ts'
import { lengths } from '../automix/plan.ts'
import { readTaping, usualTaping } from '../recording/format.ts'
import { ranges, usualRange } from '../audio/range.ts'
import { onDevice } from '../sources/device.ts'
import { apply } from '../language/apply.mjs'

export const storage = 'deckforge.options.v1'
export const standard = {language:'en',theme:'dark',step:5,compact:false,protect:true,analyze:false,autoGain:true,restore:true,quantize:true,coloured:true,covers:false,listen:false,survey:false,slip:[false,false],scratch:[true,true],mixBeats:16,picking:{on:false,from:0,shape:'keep'} as Picking,swapBass:true,keyLock:[true,true],tempoRange:[usualRange,usualRange],taping:usualTaping,split:null as number|null}
export type Options = typeof standard
export function readOptions(raw:string|null):Options {
  try {
    const data = JSON.parse(raw||'{}')
    return {
      // A language pack may load later, so its code is kept even when it is not known yet.
      language:/^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(data.language)?data.language:standard.language,
      // The same for a theme: its pack may load later.
      theme:typeof data.theme==='string' && /^[a-z][a-z0-9.-]{0,80}$/.test(data.theme)?data.theme:standard.theme,
      step:[1,2,5,10,20].includes(data.step)?data.step:standard.step,
      compact:data.compact===true,
      protect:data.protect!==false,
      // A tablet downloads a track once, whole, so its analysis costs nothing more.
      analyze:onDevice() || data.analyze===true,
      autoGain:data.autoGain!==false,
      restore:data.restore!==false,
      quantize:data.quantize!==false,
      coloured:data.coloured!==false,
      covers:data.covers===true,
      listen:data.listen===true,
      survey:data.survey===true,
      scratch:[0,1].map(i=>data.scratch?.[i]!==false),
      slip:[0,1].map(i=>data.slip?.[i]===true),
      mixBeats:lengths.includes(data.mixBeats)?data.mixBeats:standard.mixBeats,
      picking:{on:data.picking?.on===true,from:Number.isSafeInteger(data.picking?.from) && data.picking.from>0 ? data.picking.from : 0,
        shape:shapes.includes(data.picking?.shape) ? data.picking.shape : 'keep'},
      swapBass:data.swapBass!==false,
      keyLock:[0,1].map(i=>data.keyLock?.[i]!==false),
      tempoRange:[0,1].map(i=>ranges.includes(data.tempoRange?.[i])?data.tempoRange[i]:usualRange),
      // Version 0.21 kept only the WAV settings.
      taping:readTaping(data.taping??{wav:data.wav}),
      split:Number.isFinite(data.split)?data.split:null
    }
  } catch { return {...standard,analyze:onDevice()} }
}
// Read before the first render, so the window does not open in another theme.
export function savedTheme() {
  try {return readOptions(localStorage.getItem(storage)).theme} catch {return standard.theme}
}
export function useOptions() {
  const [options,set] = useState(()=>{
    let first = standard
    try {first = readOptions(localStorage.getItem(storage))} catch { /* Storage is closed. */ }
    apply(first.language)
    return first
  })
  const [failed,report] = useState(false)
  function change(patch:Partial<Options>) {
    const next = {...options,...patch}
    // Before the new render, so the whole page changes at once.
    if (patch.language) apply(patch.language)
    set(next)
    try {
      localStorage.setItem(storage,JSON.stringify(next))
      report(false)
    } catch { report(true) }
  }
  const latest = useRef(change)
  latest.current = change
  const choose = useCallback((language:string)=>latest.current({language}),[])
  return {options,change,choose,failed}
}
