import { useMemo, useState, type RefObject } from 'react'
import { tr } from '../language/translate.mjs'
import { memberId } from '../library/members'
import type { Playlist } from '../sources/desktop'
import type { Track } from '../sources/local'

export type Ratings = ReadonlyMap<string,number|null>

// Ratings of server tracks live in the playlists that hold them, or until the application closes.
export function useRating(catalog:RefObject<Map<string,Track>>,publish:()=>void,
  {lists,setLists,warn}:{lists:Playlist[],setLists:(lists:Playlist[])=>void,warn:(text:string)=>void}) {
  const [chosen,set] = useState<Ratings>(new Map())
  const ratings = useMemo<Ratings>(()=>new Map([
    ...lists.flatMap(list=>list.guests).map(guest=>[guest.key,guest.rating] as const),...chosen]),[lists,chosen])
  async function rate(tracks:Track[],rating:number|null) {
    const ids = tracks.map(memberId)
    set(old=>new Map([...old,...tracks.filter(track=>track.source).map(track=>[memberId(track),rating] as const)]))
    for (const id of ids) {
      const item = catalog.current.get(id)
      if (item) catalog.current.set(id,{...item,rating})
    }
    publish()
    try {
      const next = await window.deckforge?.rate(ids,rating)
      if (next) setLists(next)
    } catch {warn(tr('Nu am putut salva ratingul în SQLite.'))}
  }
  return {ratings,rate}
}
