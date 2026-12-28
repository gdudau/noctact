import type { Track } from '../sources/local'

// Only references are saved. The library and the connections remain the source for everything else.
export type Packed = {id:string,name:string,source?:string}
export type Place = {track:Packed,time:number,rate:number,cue:number|null,repeat:boolean}
export const levels = {A:[0,100],B:[0,100],cross:[-1,1],master:[0,100]} as const
export type Level = keyof typeof levels
export const usual:Record<Level,number> = {A:80,B:80,cross:0,master:75}
export type State = {
  decks:(Place|null)[],queue:Packed[],
  levels:Partial<Record<Level,number>>,list:number
}
export const storage = 'deckforge.session.v1'
// Only a guard against a damaged file. A real list stays whole.
export const longest = 5000
export const blank = ():State=>({decks:[null,null],queue:[],levels:{},list:0})

// Remote tracks get a new address at every connection, so the stable key is kept instead.
export function pack({id,name,source,noteKey}:Track):Packed {
  return source ? {id:noteKey??id,name,source} : {id,name}
}

export const number = (value:unknown,min:number,max:number)=>
  typeof value==='number' && value>=min && value<=max ? value : undefined
export const seconds = (value:unknown)=>number(value,0,1e6)

export function packed(value:any):Packed|undefined {
  if (typeof value?.id!=='string' || typeof value.name!=='string') return
  const {id,name} = value
  // Before 0.17 Jellyfin was the only connection and had no name of its own.
  const source = value.remote===true ? 'jellyfin' : value.source
  return typeof source==='string' ? {id,name,source} : {id,name}
}
function place(value:any):Place|null {
  const track = packed(value?.track)
  return track ? {track,time:seconds(value.time)??0,rate:number(value.rate,.5,1.5)??1,
    cue:seconds(value.cue)??null,repeat:value.repeat===true} : null
}

export function parse(raw:string|null|undefined):State {
  const state = blank()
  try {
    const data = JSON.parse(raw||'{}')
    state.decks = state.decks.map((_,i)=>place(data.decks?.[i]))
    if (Array.isArray(data.queue)) state.queue = data.queue.slice(0,longest).flatMap((item:unknown)=>packed(item)??[])
    for (const key of Object.keys(levels) as Level[]) {
      const [min,max] = levels[key]
      const value = number(data.levels?.[key],min,max)
      if (value!==undefined) state.levels[key] = value
    }
    if (Number.isSafeInteger(data.list) && data.list>0) state.list = data.list
    return state
  } catch {return blank()}
}

// Puts late arrivals back where they were, around what was added or moved meanwhile.
export function weave<T>(items:T[],arrivals:T[],order:string[],key:(item:T)=>string) {
  const result = [...items]
  const rank = (item:T)=>order.indexOf(key(item))
  for (const item of arrivals) {
    if (result.some(other=>key(other)===key(item))) continue
    const next = result.findIndex(other=>rank(other)>rank(item))
    result.splice(next<0 ? result.length : next,0,item)
  }
  return result
}

type Store = Pick<Storage,'getItem'|'setItem'>
export function createMemory(store:Store|undefined,enabled:boolean,delay=400) {
  let state = blank()
  let timer:ReturnType<typeof setTimeout>|undefined
  const watchers = new Set<()=>void>()
  try {if (enabled) state = parse(store?.getItem(storage))}
  catch { /* Without storage the session starts empty. */ }
  function flush() {
    clearTimeout(timer)
    timer = undefined
    try {store?.setItem(storage,JSON.stringify(state))}
    catch { /* The set goes on, only the next start is empty. */ }
  }
  function update(patch:Partial<State>) {
    state = {...state,...patch}
    timer ??= setTimeout(flush,delay)
    watchers.forEach(run=>run())
  }
  return {
    get state() {return state},
    update,flush,
    watch(run:()=>void) {
      watchers.add(run)
      return ()=>{watchers.delete(run)}
    },
    deck:(index:number,value:Place|null)=>update({decks:state.decks.map((old,i)=>i===index?value:old)}),
    level:(key:Level,value:number)=>update({levels:{...state.levels,[key]:value}})
  }
}
