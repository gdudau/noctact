import type { Play } from '../history/plays'
import type { Guest, Playlist } from '../sources/desktop'
import type { Track } from '../sources/local'
import { matcher } from './rules.mjs'

export type Rule = {field:string,op:string,value:string|number}
export type Rules = {all:boolean,items:Rule[]}
export type Pool = {tracks:Track[],guests:Guest[],plays:Map<string,{count:number,last:number}>,now:number}

// Tracks of servers are known only through the ordinary playlists that hold them.
export function pool(lists:Playlist[],tracks:Track[],history:Play[],now=Date.now()):Pool {
  const plays:Pool['plays'] = new Map()
  for (const {key,played} of history) {
    const known = plays.get(key)
    plays.set(key,{count:(known?.count??0)+1,last:Math.max(known?.last??0,played)})
  }
  const guests = [...new Map(lists.flatMap(list=>list.guests).map(guest=>[guest.key,guest])).values()]
  return {tracks,guests,plays,now}
}

export function select(rules:Rules,{tracks,guests,plays,now}:Pool) {
  const fits = matcher(rules,plays,now)
  const local = tracks.filter(track=>fits(track,track.id))
  const remote = guests.filter(guest=>fits({...guest,musicalKey:guest.userKey??guest.musicalKey},guest.key))
  return {tracks:[...local.map(track=>track.id),...remote.map(guest=>guest.key)],guests:remote}
}

// Smart playlists get their tracks here. After this they behave like all the others.
export const filled = (lists:Playlist[],source:Pool)=>
  lists.map(list=>list.rules ? {...list,...select(list.rules,source)} : list)
