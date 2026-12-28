import { names } from '../audio/fxSettings.ts'

import { rows, pad, legend } from './physical.ts'
import { isCustom } from './custom.ts'
import { word } from '../language/translate.mjs'
export { rows, pad, legend }

export const mixer = [
  ['left',word('Crossfader spre A')],['right',word('Crossfader spre B')],['center',word('Crossfader la centru')],
  ['cutA',word('Crossfader complet A')],['cutB',word('Crossfader complet B')],
  ['auto',word('AutoMix · pornește sau oprește')],['skip',word('AutoMix · treci acum')],
  ['quantize',word('Cuantizare · pornește sau oprește')]
]
export const samplers = [...Array.from({length:8},(_,i)=>['sample'+i,'Sampler '+(i+1)]),['hush',word('Oprește toate samplerele')]]
export const library = [['prev',word('Piesa anterioară')],['next',word('Piesa următoare')]]
// Home row for each hand. Stop sits one row lower, away from the keys used during a mix.
export const transport:Record<string,string> = {
  KeyA:'Aplay',KeyS:'Acue',KeyD:'Async',KeyZ:'Astop',KeyX:'Apfl',
  KeyJ:'Bplay',KeyK:'Bcue',KeyL:'Bsync',KeyM:'Bstop',KeyN:'Bpfl'
}
export const defaults:Record<string,string> = {
  ...transport,
  BracketLeft:'Aload',BracketRight:'Bload',ArrowLeft:'Mleft',ArrowRight:'Mright',
  Backslash:'Mcenter',ArrowUp:'Lprev',ArrowDown:'Lnext'
}
export function crossPosition(value:number,action:string,step:number) {
  switch (action) {
    case 'center': return 0
    case 'cutA': return -1
    case 'cutB': return 1
    case 'left': case 'right':
      return Math.max(-100,Math.min(100,Math.round(value*100)+(action==='left'?-step:step)))/100
  }
}
export const actions = [
  ['load',word('Încarcă piesa selectată')],
  ['play',word('Redare / pauză')],['stop',word('Stop')],['cue',word('Cue')],['sync',word('Sync')],['pfl',word('Preascultare în căști')],['repeat',word('Repetă')],
  ['back',word('Înapoi, după STOP sau un salt')],['unload',word('Scoate piesa de pe deck')],
  ['shift0',word('Shift · ține apăsat ca să ștergi repere')],
  ['lock',word('Key lock · păstrează tonalitatea')],['range',word('Intervalul de tempo')],
  ['slip',word('Slip pentru bucle')],
  ...names.map(name=>[name,'FX · '+name]),
  ...Array.from({length:8},(_,i)=>['pad'+i,'Hot Cue '+(i+1)]),
  ...['1','2','4','8','16','IN','OUT','EXIT'].map((name,i)=>['loop'+i,'Loop '+name]),
  ...['1/16','1/8','1/4','1/3','1/2','1','2','4'].map((name,i)=>['roll'+i,'Loop roll '+name]),
  ...['−1','−4','−8','−16','+1','+4','+8','+16'].map((name,i)=>['jump'+i,'Beat jump '+name])
]
export const groups = [
  {id:'M',name:'Mixer',items:mixer},{id:'L',name:word('Bibliotecă'),items:library},{id:'S',name:word('Samplere'),items:samplers},
  ...['A','B'].map(id=>({id,name:'Deck '+id,items:actions}))
]
export type Layout = {full:boolean,keys:Record<string,string>}
export type Profiles = Record<number,Layout>
export const initial:Layout = {full:true,keys:{...defaults}}
for (const [i,side] of ['A','B'].entries()) {
  rows[i+1].slice(i?0:1,i?8:9).forEach((code,n)=>initial.keys[code]=side+'pad'+n)
}
for (let i=0;i<8;i++) initial.keys['Numpad'+(i+1)] = 'Ssample'+i
export function bind(layout:Layout,code:string,action:string):Layout {
  const keys = {...layout.keys}
  for (const key of Object.keys(keys)) if (keys[key]===action) delete keys[key]
  if (action) keys[code]=action
  else delete keys[code]
  return {...layout,keys}
}
export function resolve(profiles:Profiles,id:number) {
  return profiles[id]??profiles[0]??initial
}
export function command(layout:Layout,code:string) {
  if (!layout.full && code.startsWith('Numpad')) return
  return layout.keys[code]
}
export function shortcut(layout:Layout,action:string) {
  const code = Object.keys(layout.keys).find(key=>command(layout,key)===action)
  return code ? legend(code) : ''
}
export function parse(raw:string|null,base:Record<string,string>={}):Profiles {
  const result:Profiles = {}
  const data = JSON.parse(raw||'{}')
  for (const [id,layout] of Object.entries(data??{}) as [string,Layout][]) {
    if (!/^\d+$/.test(id) || typeof layout?.full!=='boolean') continue
    let clean:Layout = {full:layout.full,keys:{...base}}
    for (const code of [...rows.flat(),...pad]) {
      const key = layout.keys?.[code]
      if (typeof key==='string' && (isCustom(key) || groups.some(g=>g.id===key[0] && g.items.some(([a])=>key.slice(1)===a))))
        clean = bind(clean,code,key)
    }
    result[+id]=clean
  }
  return result
}
