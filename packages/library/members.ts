import type { Guest } from '../sources/desktop'
import type { Track } from '../sources/local'
import { pack } from '../session/session.ts'
import { withKeys } from './keys.ts'

// How a playlist names a track. The address of a remote track changes at every connection, its key does not.
export const memberId = (track:Track)=>pack(track).id

function guest(track:Track):Guest|[] {
  const {source,name,artist=null,album=null,duration=null,bpm=null,userKey=null,rating=null,tags=null,
    autoKey=userKey ? null : track.musicalKey??null} = track
  return source ? {key:memberId(track),source,name,artist,album,duration,bpm,musicalKey:autoKey,userKey,rating,tags} : []
}
// What the database needs to add these tracks to a playlist.
export const members = (tracks:Track[])=>({tracks:tracks.map(memberId),guests:tracks.flatMap(guest)})

export type Answer = Track|'gone'|'offline'

// A track that cannot be played now keeps its row, with what was known when it was added.
export function visitor({key,source,musicalKey,userKey,...about}:Guest,answer:Answer|undefined):Track {
  const keys = {autoKey:musicalKey,userKey,heard:!!musicalKey}
  if (typeof answer==='object') return withKeys({...answer,rating:about.rating,tags:about.tags,bpm:answer.bpm??about.bpm,energy:about.energy},keys)
  return withKeys({...about,id:key,noteKey:key,source,missing:true,away:answer??'busy',
    file:{size:0,arrayBuffer:()=>Promise.reject(Error('away'))}},keys)
}
