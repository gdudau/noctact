import { alignment } from './beat.mjs'
import { pushed } from './settle.mjs'

type Beat = {bpm:number,offset:number,bar?:number}
type Media = Pick<HTMLMediaElement,'paused'|'seeking'|'currentTime'|'defaultPlaybackRate'|'preservesPitch'>
export type Pair = {media:Media,other:Media,beat?:Beat,master?:Beat,steady:boolean,limit?:number}
type Ports = {
  pair:()=>Pair,bend:(rate:number)=>void,
  // Seconds of music to catch up, slowly or at once.
  nudge:(error:number)=>void,jump:(error:number)=>void,now?:()=>number
}
// A seek needs a moment before the position can be trusted.
const quiet = 300
const samples = 5
// With key lock and a changed tempo the sound itself is only this precise, so chasing less would never end.
const fine = .006
const stretched = .014
const near = .06
// A file that cannot be placed exactly is left as it is, not corrected forever.
const most = 3
const sudden = .03
// A turned jog wheel keeps moving the track for a while after the last step.
const hand = 1500

const middle = (values:number[])=>[...values].sort((a,b)=>a-b)[values.length>>1]

// Keeps one deck on the tempo and on the beat of the other. It is called many times a second.
export function createFollow({pair,bend,nudge,jump,now=()=>performance.now()}:Ports) {
  let errors:number[] = []
  let since = 0
  let offset = 0
  let tries = 0
  let left:number|undefined
  let moved:number|undefined
  function rest(time=now()) {
    errors = []
    since = time
  }
  function again() {
    tries = 0
    left = undefined
  }
  function reset() {
    offset = 0
    moved = undefined
    again()
    rest()
  }
  // False means that the tempos can no longer meet.
  function tick() {
    const {media,other,beat,master,steady,limit} = pair()
    if (!beat || !master) return rest(),true
    const match = alignment(beat,master,media.currentTime,other.currentTime,other.defaultPlaybackRate,false,limit)
    if (!match) return false
    // A deck heard alone keeps its tempo while the other one is being prepared.
    if ((media.paused || !other.paused) && Math.abs(match.rate-media.defaultPlaybackRate)>1e-6) {
      again()
      bend(match.rate)
    }
    if (media.paused || other.paused) return reset(),true
    if (media.seeking || other.seeking || !steady) return rest(),true
    if (moved!==undefined && now()-moved<hand) return rest(),true
    if (now()-since<quiet) return true
    const raw = match.time-media.currentTime
    // Around half a beat the same distance can be read from either side.
    const turn = (value:number)=>value-Math.round(value/match.step)*match.step
    if (moved!==undefined) {
      // The place chosen with the jog wheel is kept from now on.
      errors.push(raw)
      if (errors.length<samples) return true
      offset = middle(errors)
      moved = undefined
      return rest(),true
    }
    const error = turn(raw-offset)
    if (errors.length && Math.abs(error-errors[errors.length-1])>sudden) {
      again()
      return rest(),true
    }
    errors.push(error)
    if (errors.length>samples) errors.shift()
    if (errors.length<samples) return true
    const gap = middle(errors)
    // Two detected tempos are never equal to the last digit.
    const natural = Math.abs(media.defaultPlaybackRate-1)<.002
    if (Math.abs(gap)<(natural || !media.preservesPitch ? fine : stretched)) {
      again()
      return true
    }
    if (tries===most) {
      // Only a new movement deserves new attempts.
      left ??= gap
      if (Math.abs(gap-left)>sudden) again()
      return true
    }
    // At its natural speed a track lands exactly where it is sent, while a change of speed does not.
    const leap = Math.abs(gap)>near || (natural && !tries)
    tries++
    if (leap) {
      jump(gap)
      rest()
    } else {
      nudge(gap)
      // The correction plays out before anything is measured again.
      const rate = media.defaultPlaybackRate
      rest(now()+Math.abs(gap/(pushed(rate,gap)-rate))*1000)
    }
    return true
  }
  return {tick,reset,shift() {moved = now()}}
}
