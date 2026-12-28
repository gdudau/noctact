import { tr } from '../language/translate.mjs'
// Channel messages only. Clock, active sensing and SysEx are ignored.
export type Message = {id:string,type:'note'|'cc'|'bend',channel:number,number:number,value:number}

export function decode(data:ArrayLike<number>):Message|undefined {
  const [status,first=0,second=0] = Array.from(data)
  const channel = (status&15)+1
  switch (status>>4) {
    case 8: return {id:`note:${channel}:${first}`,type:'note',channel,number:first,value:0}
    case 9: return {id:`note:${channel}:${first}`,type:'note',channel,number:first,value:second}
    case 11: return {id:`cc:${channel}:${first}`,type:'cc',channel,number:first,value:second}
    case 14: return {id:`bend:${channel}`,type:'bend',channel,number:0,value:second*128+first}
  }
}

export const validId = (id:string)=>/^(note:([1-9]|1[0-6]):\d{1,3}|cc:([1-9]|1[0-6]):\d{1,3}|bend:([1-9]|1[0-6]))$/.test(id)

export function describe(id:string) {
  const [type,channel,number] = id.split(':')
  const name = type==='note' ? tr('Notă {number}',{number}) : type==='cc' ? 'CC '+number : 'Pitch bend'
  return tr('{name} · canal {channel}',{name,channel})
}

// Position from 0 to 1. The middle step of the hardware gives exactly one half, so neutral is reachable.
export function position(value:number,fine:boolean) {
  const middle = fine ? 8192 : 64
  return value<=middle ? value/middle/2 : .5+(value-middle)/(middle-1)/2
}
