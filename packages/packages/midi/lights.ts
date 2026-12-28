import type { Mapping } from './mapping.ts'

export type Light = {on:boolean,value:number}
export type Lights = Record<string,Light>
export const usual:Light = {on:true,value:127}
export const storage = 'deckforge.midi.lights.v1'

export function parseLights(raw:string|null):Lights {
  const result:Lights = {}
  try {
    for (const [device,item] of Object.entries(JSON.parse(raw||'{}')??{}) as [string,Light][]) {
      const value = Math.trunc(item?.value)
      if (value>=1 && value<=127) result[device] = {on:item.on!==false,value}
    }
  } catch { /* Unreadable settings return to the usual ones. */ }
  return result
}

// Most controllers light a button when they receive the same message the button sends.
export function lightMessage(control:string,value:number) {
  const [type,channel,number] = control.split(':')
  if (type==='bend') return
  return [(type==='note' ? 144 : 176)+(+channel)-1,+number,value]
}

type Output = {send:(data:number[])=>void}
export function createLights(lit:(id:string)=>boolean|undefined) {
  const outputs = new Map<string,Output>()
  const sent = new Map<string,number>()
  function put(device:string,control:string,value:number,force=false) {
    const output = outputs.get(device)
    const key = device+'\n'+control
    const message = lightMessage(control,value)
    if (!output || !message || (!force && (sent.get(key)??0)===value)) return
    try {
      output.send(message)
      sent.set(key,value)
    } catch { /* The device was unplugged. */ }
  }
  function show(device:string,mapping:Mapping,{on,value}:Light,only?:string) {
    for (const [control,item] of Object.entries(mapping)) {
      if (item.mode!=='button' || (only && item.target!==only)) continue
      const state = lit(item.target)
      if (state!==undefined) put(device,control,on && state ? value : 0)
    }
  }
  return {
    show,
    // Some buttons switch off their own light on release, so the state is sent once more.
    repeat(device:string,control:string,mapping:Mapping,{on,value}:Light) {
      const goal = mapping[control]?.target
      const state = goal ? lit(goal) : undefined
      if (on && state!==undefined) put(device,control,state ? value : 0,true)
    },
    dark(device?:string) {
      for (const [key,value] of sent) {
        const [name,control] = key.split('\n')
        if (value && (!device || name===device)) put(name,control,0)
      }
    },
    attach(name:string,output:Output) {
      if (outputs.get(name)===output) return false
      outputs.set(name,output)
      for (const key of sent.keys()) if (key.startsWith(name+'\n')) sent.delete(key)
      return true
    },
    detach:(name:string)=>{outputs.delete(name)}
  }
}
