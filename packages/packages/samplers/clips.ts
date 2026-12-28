import { number, packed, seconds, storage as session, type Packed } from '../session/session.ts'

export type Clip = {track:Packed,start:number,length:number,volume:number}
export type Kit = {volume:number,clips:(Clip|null)[]}
export const storage = 'deckforge.samplers.v1'
export const pads = 8
// Zero means to the end of the track.
export const lengths = [1,2,3,5,10,15,30,0]
export const usual = {start:0,length:3,volume:50}
export const blank = ():Kit=>({volume:100,clips:Array(pads).fill(null)})

function clip(value:any):Clip|null {
  const track = packed(value?.track)
  return track ? {track,start:seconds(value.start)??usual.start,
    length:lengths.includes(value.length) ? value.length : usual.length,volume:number(value.volume,0,100)??usual.volume} : null
}
export function parse(raw:string|null|undefined):Kit {
  try {
    const data = JSON.parse(raw||'{}')
    return {volume:number(data?.volume,0,100)??100,clips:blank().clips.map((_,i)=>clip(data?.clips?.[i]))}
  } catch {return blank()}
}

type Store = Pick<Storage,'getItem'|'setItem'>
// The samplers return at every start, even when the session does not.
export function createKit(store?:Store) {
  let state = blank()
  function save(next:Kit) {
    state = next
    try {store?.setItem(storage,JSON.stringify(state))}
    catch { /* The pads still work until the application closes. */ }
  }
  try {
    const raw = store?.getItem(storage)
    if (raw) state = parse(raw)
    else {
      // Before 0.30 four pads were part of the session, which forgets them at its next change.
      const old = JSON.parse(store?.getItem(session)||'{}')?.pads
      if (Array.isArray(old) && old.some(Boolean)) save(parse(JSON.stringify({clips:old})))
    }
  } catch { /* Without storage the pads start empty. */ }
  return {get state() {return state},save}
}

function open() {
  try {return createKit(typeof window==='undefined' ? undefined : localStorage)}
  catch {return createKit()}
}
export const kit = open()
