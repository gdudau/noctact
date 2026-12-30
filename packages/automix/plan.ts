import { alignment } from '../audio/beat.mjs'
import type { Side } from './ports'

export type Beat = {bpm:number,offset:number,bar?:number}
export type Part = {beat?:Beat,rate:number,duration:number}
export function describe({media,beat,track}:Side):Part {
  return {beat,rate:media.defaultPlaybackRate,duration:Number.isFinite(media.duration) ? media.duration : track?.duration??0}
}
export const lengths = [8,16,32,64]
// Two rhythms that cannot be matched should not be heard together for long.
const apart = 6

// Where the music really begins and ends, without the silence around it.
export function edges(peaks:ArrayLike<number>|undefined,duration:number) {
  let loudest = 0
  for (let i=0;i<(peaks?.length??0);i++) loudest = Math.max(loudest,peaks![i])
  if (!peaks || !loudest) return {start:0,end:duration}
  const heard = loudest*.06
  let first = 0, last = peaks.length-1
  while (peaks[first]<heard) first++
  while (peaks[last]<heard) last--
  return {start:first/peaks.length*duration,end:(last+1)/peaks.length*duration}
}

// Real seconds of the transition, and whether the next track can follow the same beat.
export function blend(from:Part,to:Part,beats:number) {
  const synced = !!from.beat && !!to.beat && !!alignment(to.beat,from.beat,0,0,from.rate)
  const beat = from.beat ? 60/(from.beat.bpm*from.rate) : .5
  const wanted = synced ? beats*beat : Math.min(apart,beats*beat)
  return {synced,seconds:Math.min(wanted,from.duration/from.rate/3,to.duration/3)}
}

// Bars can meet only when both tracks follow the same beat and both know where a bar begins.
export const barred = (from:Part,to:Part,synced:boolean)=>synced && from.beat?.bar!==undefined && to.beat?.bar!==undefined

// The last beginning of a bar that still leaves room for the whole transition. Half a beat over is
// accepted, because the last sound of a track fades past its final beat.
export function barline(beat:Beat,time:number) {
  const period = 60/beat.bpm, bar = beat.bar??beat.offset
  return bar+Math.floor((time+period/2-bar)/(4*period))*4*period
}

// Seconds until the basses change places: the beat nearest to the middle, on a bar when it is known.
export function middle(beat:Beat,rate:number,time:number,seconds:number) {
  const unit = (beat.bar===undefined ? 1 : 4)*60/beat.bpm, start = beat.bar??beat.offset
  const half = time+seconds/2*rate
  return Math.max(0,(start+Math.round((half-start)/unit)*unit-time)/rate)
}

// The first bar of the music, or else its first beat, with room for the half beat that SYNC may go back.
export function entry(start:number,beat?:Beat) {
  if (!beat) return start
  const length = 60/beat.bpm
  // The measured start can be slightly later than the beat it belongs to.
  if (beat.bar!==undefined) return beat.bar+Math.max(0,Math.ceil((start-length/4-beat.bar)/(4*length)))*4*length
  const first = Math.max(start,length/2)
  return beat.offset+Math.ceil((first-beat.offset)/length-1e-6)*length
}
