import { useCallback, useEffect, useRef, useState } from 'react'
import type { Engine } from '../audio/engine'
import { initial, plan, readSetup, type CueState, type Device, type Setup } from './outputs'

const storage = 'deckforge.outputs.v1'

async function list():Promise<Device[]> {
  const found = await navigator.mediaDevices?.enumerateDevices().catch(()=>[])??[]
  return found.filter(item=>item.kind==='audiooutput' && item.label && !['default','communications'].includes(item.deviceId))
    .map(({deviceId:id,label})=>({id,label}))
}

export function useOutputs(engine:Engine) {
  const [setup,set] = useState<Setup>(()=>{
    try {return readSetup(localStorage.getItem(storage))}
    catch {return initial}
  })
  const [devices,show] = useState<Device[]>()
  const [state,report] = useState<CueState>('off')
  const [failed,warn] = useState(false)
  const [listening,choose] = useState([false,false])
  const refresh = useCallback(async()=>{
    const found = await list()
    show(old=>JSON.stringify(old)===JSON.stringify(found) ? old : found)
  },[])
  const active = state==='on'
  // Chromium may not report a removed device until it is asked. The system then moves the headphone
  // stream to another output, possibly the speakers, so the check is frequent while it plays.
  useEffect(()=>{
    void refresh()
    const media = navigator.mediaDevices
    const timer = setInterval(refresh,active?300:2000)
    media?.addEventListener('devicechange',refresh)
    return ()=>{
      clearInterval(timer)
      media?.removeEventListener('devicechange',refresh)
    }
  },[refresh,active])

  const next = devices ? plan(setup,devices) : undefined
  const turn = useRef(0)
  useEffect(()=>{
    if (!next) return
    engine.route(next.main).then(()=>warn(false),()=>warn(true))
  },[engine,next?.main])
  useEffect(()=>{
    if (!next) return
    const mine = ++turn.current
    if (!next.cue) {
      engine.cue.close()
      report(next.state)
      return
    }
    engine.cue.open(next.cue).then(()=>{if (mine===turn.current) report('on')},
      ()=>{if (mine===turn.current) report('error')})
  },[engine,next?.cue,next?.state])
  useEffect(()=>{engine.cue.blend(setup.blend)},[engine,setup.blend])
  useEffect(()=>{engine.cue.level(setup.level)},[engine,setup.level])

  function change(patch:Partial<Setup>) {
    const value = {...setup,...patch}
    set(value)
    try {localStorage.setItem(storage,JSON.stringify(value))}
    catch { /* The choice still applies in this session. */ }
  }
  function listen(index:number) {
    const on = !listening[index]
    engine.cue.listen(index,on)
    choose(old=>old.map((value,i)=>i===index?on:value))
  }
  return {setup,devices,state,change,refresh,listening,listen,lost:!!next?.lost,failed}
}
export type Outputs = ReturnType<typeof useOutputs>
