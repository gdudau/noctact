import { useEffect, useRef, useState } from 'react'
import type { Engine } from '../audio/engine'
import { tr } from '../language/translate.mjs'
import type { Saved } from './bridge'
import { capture, prepare } from './capture'
import { clock } from './clock'
import { chosen, type Taping } from './format'

type Phase = 'off'|'busy'|'on'

export function useRecording(engine:Engine,taping:Taping,say:(text:string)=>void,warn:(text:string)=>void) {
  const [phase,set] = useState<Phase>('off')
  const [seconds,count] = useState(0)
  const halt = useRef<(()=>Promise<void>)|undefined>(undefined)
  const desktop = window.deckforge?.recording

  function report(saved:Saved|null) {
    if (!saved) return
    const values = {name:saved.name,time:clock(saved.seconds)}
    if (saved.problem) warn(saved.problem+' '+tr('S-a păstrat {name}, {time}.',values))
    else say(tr('Mix salvat în Muzică/NOCTACT: {name}, {time}.',values))
  }
  const latest = useRef(report)
  latest.current = report
  useEffect(()=>desktop?.onEnd(saved=>{
    void halt.current?.()
    halt.current = undefined
    set('off')
    latest.current(saved)
  }),[desktop])

  // Closing saves the file, but it also ends a recording that may still be wanted.
  useEffect(()=>{
    if (phase!=='on') return
    const ask = (e:BeforeUnloadEvent)=>e.preventDefault()
    window.addEventListener('beforeunload',ask)
    return ()=>window.removeEventListener('beforeunload',ask)
  },[phase])

  async function start() {
    if (!desktop) return
    set('busy')
    count(0)
    let opened = false
    try {
      const {output} = engine
      const rate = output.context.sampleRate
      await prepare(output.context)
      const {problem} = await desktop.start(rate,chosen(taping))
      if (problem) {
        warn(problem)
        return set('off')
      }
      opened = true
      let bytes = 0
      halt.current = capture(output,block=>{
        bytes += block.byteLength
        desktop.write(block)
        count(Math.floor(bytes/8/rate))
      })
      set('on')
    } catch {
      if (opened) await desktop.stop().catch(()=>null)
      set('off')
      warn(tr('Înregistrarea nu a pornit.'))
    }
  }
  async function stop() {
    if (!desktop) return
    set('busy')
    const end = halt.current
    halt.current = undefined
    await end?.()
    try {report(await desktop.stop())}
    catch {warn(tr('Înregistrarea nu s-a încheiat corect. Verifică fișierul din Muzică/NOCTACT.'))}
    set('off')
  }
  return {available:!!desktop,phase,seconds,toggle:()=>void (phase==='on' ? stop() : phase==='off' && start())}
}
