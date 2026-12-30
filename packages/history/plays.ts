import { current as language, tr } from '../language/translate.mjs'
import type { Choice } from '../advisor/pick'
import type { Guest } from '../sources/desktop'

export type Play = {id:number,part:number,played:number,key:string,source:string|null,
  name:string,artist:string|null,album:string|null,duration:number|null,
  // Why AutoMix chose it, as JSON. Null when the person did.
  chosen?:string|null}
// The newest play is first. current is the set that is still going on.
export type Log = {plays:Play[],current:number|null}
export const silent:Log = {plays:[],current:null}

// When each track was last played in the current set.
export const marks = ({plays,current}:Log)=>
  new Map(plays.filter(play=>play.part===current).reverse().map(play=>[play.key,play.played]))

export function sets(plays:Play[]) {
  const parts = new Map<number,Play[]>()
  for (const play of plays) parts.set(play.part,[play,...parts.get(play.part)??[]])
  return [...parts].map(([part,items])=>({part,items}))
}

// A playlist keeps each track once. Files that left the library cannot return through it.
export function asList(items:Play[],known:(id:string)=>boolean) {
  const kept = [...new Map(items.filter(play=>play.source || known(play.key)).map(play=>[play.key,play])).values()]
  const guests = kept.flatMap(({key,source,name,artist,album,duration}):Guest|[]=>
    source ? {key,source,name,artist,album,duration,bpm:null,musicalKey:null,userKey:null,rating:null,tags:null} : [])
  return {tracks:kept.map(play=>play.key),guests}
}

// A damaged reason only hides the explanation.
export function reason({chosen}:Play):Choice|undefined {
  try {
    const value = chosen ? JSON.parse(chosen) : undefined
    return value && typeof value==='object' ? value : undefined
  } catch {return}
}

const format = (options:Intl.DateTimeFormatOptions)=>(time:number)=>new Intl.DateTimeFormat(language(),options).format(time)
export const hour = format({hour:'2-digit',minute:'2-digit'})
export const day = format({day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})
export const markTitle = (time:number)=>tr('Redată în setul curent, la {time}',{time:hour(time)})
