import { useContext, useMemo } from 'react'
import { fits } from '../audio/harmony.mjs'
import type { Session } from '../connections/store'
import type { Playlist } from '../sources/desktop'
import { inside } from '../sources/folders'
import type { Track } from '../sources/local'
import { sorted, type Order } from './order'
import { useGuests } from './useGuests'
import { withKeys } from './keys'
import { memberId } from './members'
import { tagged, tags } from './tags.mjs'
import { tagName, Tags } from './useTags'
import type { Ratings } from '../ui/useRating'
import type { Choices } from '../ui/useKeyChoice'

type View = {
  tracks:Track[],remote?:Track[],list?:Playlist,folder:string,lost:boolean,
  filter:string,match?:string|null,order:Order,sessions:Session[],analyze:boolean,choices:Choices,ratings:Ratings
}

// The rows on screen: one place, then the search, the key filter and the order.
export function useShown({tracks,remote,list,folder,lost,filter,match,order,sessions,analyze,choices,ratings}:View) {
  const {names,masks} = useContext(Tags)
  const guest = useGuests(list,sessions,analyze)
  const whole = useMemo(()=>{
    if (lost) return tracks.filter(track=>track.missing)
    if (!list) return folder ? tracks.filter(t=>inside(t.folder,folder)) : tracks
    const known = new Map(tracks.map(track=>[track.id,track]))
    const guests = new Map(list.guests.map(item=>[item.key,item]))
    return list.tracks.flatMap(id=>known.get(id)??(guests.has(id) ? guest(guests.get(id)!) : []))
  },[tracks,list,folder,lost,guest])
  const visible = useMemo(()=>{
    const query = remote ? '' : filter.toLowerCase()
    // A page of a server knows nothing about the keys and labels chosen here.
    const page = remote?.map(track=>{
      const id = memberId(track)
      const rated = ratings.has(id) ? {...track,rating:ratings.get(id)} : track
      const known = masks.has(id) ? {...rated,tags:masks.get(id)} : rated
      return id in choices ? withKeys(known,{userKey:choices[id]}) : known
    })
    const found = query ? whole.filter(t=>[t.name,t.filename,t.artist,t.album,t.musicalKey,t.bpm?.toString(),
      ...tags.map((_,slot)=>tagged(t.tags,slot) ? tagName(names,slot) : '')]
      .some(value=>value?.toLowerCase().includes(query))) : page??whole
    return sorted(match ? found.filter(track=>fits(match,track.musicalKey)) : found,order)
  },[whole,remote,filter,match,order,choices,ratings,masks,names])
  return {whole,visible}
}
