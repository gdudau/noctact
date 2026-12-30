import { visitor } from '../library/members.ts'
import type { Guest } from '../sources/desktop'
import type { Track } from '../sources/local'
import type { Ratings } from '../ui/useRating'
import type { Choices } from '../ui/useKeyChoice'

// What is known about the tracks of the connected servers. The playlists may know what the analysis does not.
export function known(rows:Iterable<Guest>,guests:Guest[],scopes:string[],choices:Choices,ratings:Ratings) {
  const all = new Map<string,Guest>()
  const here = ({key}:Guest)=>scopes.some(scope=>key.startsWith(scope+':'))
  for (const guest of guests) if (here(guest)) all.set(guest.key,guest)
  for (const row of rows) {
    if (!here(row)) continue
    const old = all.get(row.key)
    all.set(row.key,{...row,bpm:row.bpm??old?.bpm??null,musicalKey:row.musicalKey??old?.musicalKey??null,userKey:row.userKey??old?.userKey??null})
  }
  for (const [key,guest] of all) {
    all.set(key,{...guest,rating:ratings.get(key)??null,tags:guest.tags??null,userKey:key in choices ? choices[key] : guest.userKey})
  }
  return all
}

// To be compared, a track needs no address. It is asked for only after the track is chosen.
export const candidate = (guest:Guest):Track=>({...visitor(guest,undefined),missing:undefined,away:undefined})

// The chosen tracks with their addresses. What the server no longer has leaves its place to the next one.
export function addressed<T extends {track:Track}>(chosen:T[],far:ReadonlyMap<string,Guest>,resolve:(guest:Guest)=>Track,most:number):T[] {
  return chosen.map(item=>{
    const guest = far.get(item.track.id)
    return guest ? {...item,track:resolve(guest)} : item
  }).filter(({track})=>track.away!=='gone').slice(0,most)
}
