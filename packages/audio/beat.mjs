import { coarseTempo } from './tempo.mjs'
import { fitGrid } from './grid.mjs'
import { beats } from './bar.mjs'
import { onKick } from './kick.mjs'

function attacks(peaks) {
  const onset = new Float32Array(peaks.length)
  for (let i=2;i<peaks.length;i++) {
    onset[i] = Math.max(0,peaks[i]-Math.max(peaks[i-1],peaks[i-2])-2)
  }
  return onset
}

const readable = (hz,seconds)=>seconds>=6 && Number.isFinite(hz) && hz>=25

// Looks for the exact grid around a tempo given by hand. The second pass removes the drift
// that the wide search leaves inside each block.
export function fitNear(peaks, seconds, bpm) {
  const hz = peaks.length/seconds
  if (!readable(hz,seconds)) return
  const onset = attacks(peaks)
  if (!onset.some(Boolean)) return
  return fitGrid(onset,hz,fitGrid(onset,hz,bpm,.03).bpm)
}

// Bands are optional. With them the beat is the one that carries the kick.
/** @param {ArrayLike<number>} peaks @param {number} seconds @param {ArrayLike<number>} [bands] */
export function detectBeat(peaks, seconds, bands) {
  const hz = peaks.length/seconds
  if (!readable(hz,seconds)) return
  const onset = attacks(peaks)
  // Slight smoothing keeps beats that fall between two samples comparable.
  const near = i=>onset[i]??0
  const smooth = onset.map((value,i)=>(3*value+2*(near(i-1)+near(i+1))+near(i-2)+near(i+2))/9)
  const bpm = coarseTempo(smooth,hz)
  // Fast tracks have few samples per beat, so the first pass may stop at the edge of its range.
  if (!bpm) return
  const beat = fitGrid(onset,hz,fitGrid(onset,hz,bpm).bpm)
  return bands ? onKick(peaks,bands,hz,beat) : beat
}

// The stored tempo picks the octave. A value unrelated to the rhythm, such as a wrong tag, is ignored.
export function retune(beat, tempo) {
  if (!beat || !(tempo>0)) return beat
  const octave = Math.log2(tempo/beat.bpm)
  if (Math.abs(octave-Math.round(octave))>.06) return beat
  const bpm = beat.bpm*2**Math.round(octave)
  return {bpm,offset:beat.offset%(60/bpm)}
}

export const usualLimit = .16
// Half and double time also match, for example 87 with 174 BPM. A wide limit can allow several, and
// the one that changes the track least is used. With bars, the first beats of the
// bars meet, when both tracks have them. The step is the distance to the next equally good position.
export function alignment(target, source, time, reference, speed, bars = false, limit = usualLimit) {
  const change = value=>value*source.bpm*speed/target.bpm
  const factor = [1,.5,2].reduce((best,value)=>
    Math.abs(Math.log(change(value)))<Math.abs(Math.log(change(best))) ? value : best)
  if (!(Math.abs(change(factor)-1)<=limit+1e-9)) return
  const whole = bars && target.bar!==undefined && source.bar!==undefined
  const [to,from] = whole ? [target.bar,source.bar] : [target.offset,source.offset]
  const unit = Math.min(1,factor)*(whole ? beats : 1)
  const phase = factor*(reference-from)*source.bpm/60
  const delta = phase - (time-to)*target.bpm/60
  return {rate:factor*source.bpm*speed/target.bpm,time:time+(delta-Math.round(delta/unit)*unit)*60/target.bpm,step:unit*60/target.bpm}
}
