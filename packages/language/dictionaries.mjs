import { current, use } from './translate.mjs'
import { english } from './en/index.mjs'

// Romanian is the source text, so it needs no dictionary.
const included = {en:{name:'English',texts:english},ro:{name:'Română',texts:{}}}
// Shown first to a new user, and whenever a chosen language is missing.
export const initial = 'en'
// The installed language packs. The desktop process checks them before they get here.
let added = {}

const find = id=>Object.hasOwn(included,String(id)) ? included[id] : Object.hasOwn(added,String(id)) ? added[id] : undefined
export const languages = ()=>Object.entries({...added,...included}).map(([id,{name}])=>({id,name})).sort((a,b)=>
  Number(Object.hasOwn(added,a.id))-Number(Object.hasOwn(added,b.id)))
export const known = id=>!!find(id)
export const pack = id=>Object.hasOwn(added,String(id)) ? {id,...added[id]} : undefined
export function choose(id) {
  const next = known(id) ? id : initial
  use(next,find(next).texts)
  return next
}
// Replaces the installed packs. A language that is gone gives its place to English.
export function publish(packs) {
  added = Object.fromEntries(packs.map(({id,name,texts})=>[id,{name,texts}]))
  return choose(current())
}
