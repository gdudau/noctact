import type { Bass } from '../audio/bass'
import type { Glide } from '../audio/glide'
import type { Track } from '../sources/local'
import type { Beat } from './plan'

export type Side = {
  media:Pick<HTMLMediaElement,'paused'|'ended'|'error'|'currentTime'|'duration'|'defaultPlaybackRate'|'readyState'|'loop'|'pause'>
  track?:Track,beat?:Beat,peaks?:ArrayLike<number>
}
// What a deck lets AutoMix do, through the same code as its own buttons.
// The second line is what the two decks ask each other while SYNC joins them.
export type Desk = {sync:(bars?:boolean)=>boolean,bend:(rate:number)=>void,reset:()=>void,free:()=>void,
  whole:()=>boolean,following:()=>boolean,shift:()=>void}
export type Ports = {
  side:(index:number)=>Side
  desk:(index:number)=>Desk|undefined
  queue:()=>Track[]
  take:(id:string)=>void
  load:(index:number,track:Track)=>void
  play:(index:number)=>Promise<void>
  glide:Pick<Glide,'read'|'start'|'stop'>
  bass:Bass
  swaps:()=>boolean
  volume:(index:number)=>number
  beats:()=>number
  say:(text:string)=>void
  now:()=>number
}
export type Phase = 'off'|'paused'|'both'|'repeat'|'empty'|'loading'|'ready'|'mixing'
// One transition chosen in advance: the tracks by id, where the first one is when the second one starts, and from where.
export type Plan = {to:number,id:string,from:string,start:number,entry:number,beats:number}
// Once means that AutoMix stops after this transition.
export type Status = {once?:boolean,phase:Phase,side:number,next?:string,left?:number,synced?:boolean,bars?:boolean,muted?:boolean}
