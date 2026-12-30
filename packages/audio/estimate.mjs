import { detectBeat } from './beat.mjs'
import { energy } from './energy.mjs'
import { createKeyFinder } from './key.mjs'

// So many seconds are enough for the list. The deck listens to the whole track.
export const span = 90
export const rate = 12000

// The first idea about the tempo, the key and the energy, from a part of the track: 16 bits, one channel, 12 kHz.
/** @param {Int16Array} samples */
export function estimate(samples) {
  const finder = createKeyFinder(rate)
  finder.feed(samples)
  const peaks = new Uint8Array(Math.floor(samples.length/100))
  for (let i=0;i<peaks.length;i++) {
    let peak = 0
    for (let j=i*100;j<i*100+100;j++) peak = Math.max(peak,Math.abs(samples[j])/256)
    peaks[i] = peak
  }
  const bpm = detectBeat(peaks,peaks.length/120)?.bpm
  return {bpm:bpm ? Math.round(bpm*10)/10 : null,key:finder.result()??null,energy:energy(samples,rate)}
}
