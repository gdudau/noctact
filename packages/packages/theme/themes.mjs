import { dark, light } from './palettes.mjs'
import { word } from '../language/translate.mjs'

const bases = {dark,light}
const included = {dark:{name:word('Întunecată'),scheme:'dark',colors:dark},light:{name:word('Luminoasă'),scheme:'light',colors:light}}
// Used by a new user, and whenever the chosen theme is missing.
export const initial = 'dark'
export const names = Object.keys(dark)
export const scheme = base=>Object.hasOwn(bases,String(base))
const hex = /^#[0-9a-f]{6}$/i
export const fits = (name,value)=>Object.hasOwn(dark,name) && typeof value==='string' && hex.test(value)

// A theme names only what it changes. The rest comes from the included theme it starts from.
export const complete = ({base,colors})=>({...bases[base],...colors})

// The installed themes. The desktop process checks them before they get here.
let added = {}
const watchers = new Set()
export const own = id=>Object.hasOwn(included,String(id))
export const themes = ()=>[...Object.entries(included),...Object.entries(added)].map(([id,{name}])=>({id,name,own:own(id)}))
export const known = id=>own(id) || Object.hasOwn(added,String(id))
export const find = id=>own(id) ? included[id] : Object.hasOwn(added,String(id)) ? added[id] : included[initial]
export function publish(packs) {
  added = Object.fromEntries(packs.map(({id,name,base,colors})=>[id,{name,scheme:base,colors:complete({base,colors})}]))
  watchers.forEach(run=>run())
}
export function watch(run) {
  watchers.add(run)
  return ()=>{watchers.delete(run)}
}
