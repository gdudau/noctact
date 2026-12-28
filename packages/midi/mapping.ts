import { validId } from './message.ts'
import { pressed, target, type Kind } from './targets.ts'
import { word } from '../language/translate.mjs'

export const modes = {
  absolute:word('Absolut'),fine:word('Absolut fin (14 biți)'),
  twos:word('Relativ 1 / 127'),offset:word('Relativ 65 / 63'),signed:word('Relativ 1 / 65')
}
export type Mode = 'button'|keyof typeof modes
export type Binding = {target:string,mode:Mode,invert?:boolean,ticks?:number}
export type Mapping = Record<string,Binding>
export type Maps = Record<string,Mapping>

// Steps that a jog wheel sends for one full turn. It differs widely between controllers.
export const usualTicks = 256
export const isJog = (id:string)=>id.endsWith('jog')
export const validTicks = (n:unknown):n is number=>Number.isInteger(n) && (n as number)>=16 && (n as number)<=16384

export const isRelative = (mode:Mode)=>['twos','offset','signed'].includes(mode)

export function allowed(kind:Kind,control:string):Mode[] {
  if (pressed(kind)) return control.startsWith('bend') ? [] : ['button']
  if (control.startsWith('note')) return []
  if (control.startsWith('bend')) return kind==='value' ? ['fine'] : []
  const relative:Mode[] = ['twos','offset','signed']
  return kind==='turn' ? relative : ['absolute','fine',...relative]
}

// Each command has one control per device, and each control has one command.
export function bind(mapping:Mapping,control:string,binding:Binding):Mapping {
  const rest = Object.entries(mapping).filter(([id,item])=>id!==control && item.target!==binding.target)
  return {...Object.fromEntries(rest),[control]:binding}
}

export function unbind(mapping:Mapping,name:string):Mapping {
  return Object.fromEntries(Object.entries(mapping).filter(([,item])=>item.target!==name))
}

export function parse(raw:string|null):Maps {
  const result:Maps = {}
  let data:unknown
  try {data = JSON.parse(raw||'{}')}
  catch {return result}
  for (const [device,mapping] of Object.entries((data??{}) as Record<string,Mapping>)) {
    let clean:Mapping = {}
    for (const [control,item] of Object.entries(mapping??{})) {
      const goal = target(String(item?.target))
      if (!goal || !validId(control) || !allowed(goal.kind,control).includes(item.mode)) continue
      clean = bind(clean,control,{target:goal.id,mode:item.mode,...(item.invert===true ? {invert:true} : {}),
        ...(isJog(goal.id) && validTicks(item.ticks) ? {ticks:item.ticks} : {})})
    }
    if (Object.keys(clean).length) result[device] = clean
  }
  return result
}
