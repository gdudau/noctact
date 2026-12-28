import { slowest, fastest } from './gridEdit.mjs'

export const needed = 4

// Least squares over the taps. A skipped beat is counted, not averaged.
export function tapTempo(taps) {
  if (taps.length<needed) return
  const gaps = taps.slice(1).map((time,i)=>time-taps[i])
  const usual = [...gaps].sort((a,b)=>a-b)[Math.floor(gaps.length/2)]
  if (!(usual>0)) return
  const beats = [0]
  for (const gap of gaps) beats.push(beats.at(-1)+Math.max(1,Math.round(gap/usual)))
  const mean = list=>list.reduce((sum,value)=>sum+value,0)/list.length
  const x = mean(beats), y = mean(taps)
  const spread = beats.reduce((sum,n)=>sum+(n-x)**2,0)
  const period = beats.reduce((sum,n,i)=>sum+(n-x)*(taps[i]-y),0)/spread
  const bpm = 60/period
  if (!(bpm>=slowest && bpm<=fastest)) return
  return {bpm,offset:(((y-x*period)%period)+period)%period}
}

// The hand gives the tempo and the beat, the waveform gives the precision.
// Without a rhythm that agrees with the taps, the taps decide alone.
/** @param {number[]} taps @param {(bpm:number)=>({bpm:number,offset:number}|undefined)} fit */
export function tapGrid(taps,fit) {
  const hand = tapTempo(taps)
  const exact = hand && fit(hand.bpm)
  if (!exact) return hand
  let re = 0, im = 0
  for (const time of taps) {
    const turn = 2*Math.PI*(time-exact.offset)*exact.bpm/60
    re += Math.cos(turn)/taps.length
    im += Math.sin(turn)/taps.length
  }
  if (Math.hypot(re,im)<.8) return hand
  const late = Math.atan2(im,re)/(2*Math.PI)
  if (Math.abs(late)<.2) return exact
  const period = 60/exact.bpm
  return {bpm:exact.bpm,offset:(exact.offset+late*period+period)%period}
}
