import type { Playlist } from '../sources/desktop'
import type { Track } from '../sources/local'
import type { Session } from '../connections/store'
import { visitor } from './members.ts'

const most = 600
type Recall = (session:string,keys:string[])=>Promise<Track[]>

// The tracks of a playlist that can be played now, in its order. The playlist does not have to be open,
// so the remote ones are asked for here. Left counts those that are missing or cannot be reached.
export async function gather(list:Playlist,tracks:Track[],sessions:Pick<Session,'id'|'scope'|'connected'>[],recall:Recall) {
  const known = new Map(tracks.map(track=>[track.id,track]))
  const guests = new Map(list.guests.map(item=>[item.key,item]))
  const wanted = new Map<string,string[]>()
  for (const {key} of list.guests) {
    const home = sessions.find(({connected,scope})=>connected && scope && key.startsWith(scope+':'))
    if (home) wanted.set(home.id,[...wanted.get(home.id)??[],key])
  }
  const remote = new Map<string,Track>()
  await Promise.all([...wanted].map(async([id,keys])=>{
    for (let i=0;i<keys.length;i+=most) {
      // A server that does not answer only leaves its own tracks out.
      for (const track of await recall(id,keys.slice(i,i+most)).catch(()=>[])) if (track.noteKey) remote.set(track.noteKey,track)
    }
  }))
  const found = list.tracks.flatMap(id=>{
    const guest = guests.get(id), answer = remote.get(id)
    const track = known.get(id) ?? (guest && answer && visitor(guest,answer))
    return track && !track.missing ? [track] : []
  })
  return {found,left:list.tracks.length-found.length}
}
