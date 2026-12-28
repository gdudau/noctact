import { useSyncExternalStore } from 'react'
import { createTint } from '../audio/bands.mjs'
import { find, known } from './themes.mjs'

export type Skin = {light:boolean,colors:Record<string,string>,tint:(low:number,mid:number,high:number)=>string}
function skin(id:string):Skin {
  const {scheme,colors} = find(id)
  const light = scheme==='light'
  return {light,colors,tint:createTint(['wave-low','wave-mid','wave-high'].map(name=>colors[name]),light)}
}
let now = skin('dark')
const watchers = new Set<()=>void>()

// The canvases draw outside CSS, so they receive the same colours from here.
export const useSkin = ()=>useSyncExternalStore(run=>{
  watchers.add(run)
  return ()=>{watchers.delete(run)}
},()=>now,()=>now)

export function wear(id:string) {
  now = skin(id)
  const {style,dataset} = document.documentElement
  for (const [name,value] of Object.entries(now.colors)) style.setProperty('--'+name,value)
  style.colorScheme = dataset.scheme = now.light ? 'light' : 'dark'
  watchers.forEach(run=>run())
  // A saved theme may load later. The window keeps its colour until then.
  if (known(id)) window.deckforge?.theme(now.colors.screen)
}
