import { beats, wrap } from './bar.mjs'

// Pure operations on a beat grid. The offset is the first beat, inside one period.
// The bar, when it is known, is the first beat of a bar, inside four periods.
export const slowest = 40
export const fastest = 260

/** @typedef {{bpm:number,offset:number,bar?:number}} Beat */
/** @returns {Beat} */
function place(bpm,time,bar) {
  const period = 60/bpm
  return {bpm,offset:wrap(time,period),...(bar!==undefined && {bar:wrap(bar,beats*period)})}
}
const nearest = (beat,time)=>beat.offset+Math.round((time-beat.offset)*beat.bpm/60)*60/beat.bpm

export function shiftGrid(beat,seconds) {
  return place(beat.bpm,beat.offset+seconds,beat.bar===undefined ? undefined : beat.bar+seconds)
}

export function anchorGrid(beat,time) {
  return shiftGrid(beat,time-nearest(beat,time))
}

// The beat nearest to the playhead becomes the first of its bar. The grid itself stays.
export function startBar(beat,time) {
  return {...beat,bar:wrap(nearest(beat,time),beats*60/beat.bpm)}
}

// A new tempo keeps the beat nearest to the playhead in place, with its number in the bar.
export function paceGrid(beat,bpm,time) {
  if (!(bpm>=slowest && bpm<=fastest)) return
  if (!beat) return place(bpm,time)
  const kept = nearest(beat,time)
  const number = beat.bar===undefined ? undefined : Math.round((kept-beat.bar)*beat.bpm/60)
  return place(bpm,kept,number===undefined ? undefined : kept-number*60/bpm)
}

// Half or double time. A bar still begins where one began before.
export function scaleGrid(beat,factor) {
  return place(beat.bpm*factor,beat.offset,beat.bar)
}

export function beatTimes(beat,from,to) {
  const period = 60/beat.bpm
  const result = []
  const start = Math.max(0,from)
  for (let n=Math.ceil((start-beat.offset)/period-1e-9);;n++) {
    const time = beat.offset+n*period
    if (time>to) return result
    result.push(time)
  }
}

export function opensBar(beat,time) {
  if (beat.bar===undefined) return false
  return Math.round((time-beat.bar)*beat.bpm/60)%beats===0
}
