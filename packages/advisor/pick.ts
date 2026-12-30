import type { Play } from '../history/plays'
import { versions } from '../library/collection.ts'
import { memberId } from '../library/members.ts'
import type { Track } from '../sources/local'
import { propose } from './next.ts'
import { tempoChange, type Direction, type Reasons, type Song } from './score.ts'

// How the energy of a set made by AutoMix moves.
export const shapes = ['keep','raise','wave'] as const
export type Shape = typeof shapes[number]
// From is a playlist, or zero for all the music.
export type Picking = {on:boolean,from:number,shape:Shape}
// Why AutoMix chose a track, with the facts of that moment. Loose means that no tempo was near enough.
export type Choice = Partial<Reasons> & {bpm:number|null,key:string|null,energy:number|null,loose?:true}
export type Pick = {track:Track,choice:Choice}

const amount = 5
const wide = 40
// Played in one of the last sets, a track gives way to a fresh one that is almost as good.
const tired = 10
const sets = 3

// A wave turns at these energies, and also after a few tracks, because a library may not reach them.
const crest = 8, trough = 5, longest = 4
export type Wave = {rising:boolean,steps:number}
export const calm:Wave = {rising:true,steps:0}
export function sway({rising,steps}:Wave,energy?:number|null):Wave {
  const turn = steps>=longest || !!energy && (rising ? energy>=crest : energy<=trough)
  return turn ? {rising:!rising,steps:1} : {rising,steps:steps+1}
}
export const heading = (shape:Shape,{rising}:Wave):Direction=>shape==='wave' ? rising ? 'raise' : 'lower' : shape

const plain = (text?:string|null)=>text?.trim().toLowerCase()??''

/** The tracks that may follow, the best first. There is an answer as long as the music has something not played yet:
 * a set that goes on with a plain change is better than silence. Past holds the tracks of this set. */
export function pick({current,heard,tracks,plays,part,skip,past,direction}:{
  current:Track,heard:Song,tracks:Track[],plays:Play[],part:number|null,skip:Set<string>,past:Track[],direction:Direction
}):Pick[] {
  const artist = plain(current.artist)
  const other = (track:Track)=>!artist || plain(track.artist)!==artist
  const fresh = (track:Track)=>!versions(track,past).length
  // The best of another artist come first. The same artist is only better than nothing.
  const apart = (list:Pick[])=>[...list.filter(({track})=>other(track)),...list.filter(({track})=>!other(track))].slice(0,amount)
  const parts = [...new Set(plays.map(play=>play.part))].filter(value=>value!==part).slice(0,sets)
  const recent = new Set(plays.filter(play=>parts.includes(play.part)).map(play=>play.key))
  const near = propose({current,heard,tracks,plays,skip,direction,count:wide}).filter(({track})=>fresh(track))
    .map(item=>({...item,score:item.score-(recent.has(memberId(item.track)) ? tired : 0)})).sort((a,b)=>b.score-a.score)
  const facts = ({bpm=null,musicalKey:key=null,energy=null}:Track)=>({bpm,key,energy})
  if (near.length) return apart(near.map(({track,reasons})=>({track,choice:{...reasons,...facts(track)}})))
  const far = tracks.filter(track=>!track.missing && !track.away && !skip.has(memberId(track)))
    .map(track=>({track,gap:heard.bpm && track.bpm ? Math.abs(tempoChange(heard.bpm,track.bpm)) : Infinity}))
    .sort((a,b)=>a.gap===b.gap ? 0 : a.gap-b.gap)
  const found:Pick[] = []
  let others = 0
  for (const {track} of far) {
    if (others===amount) break
    if (!fresh(track)) continue
    if (other(track)) others++
    found.push({track,choice:{...facts(track),loose:true}})
  }
  return apart(found)
}
