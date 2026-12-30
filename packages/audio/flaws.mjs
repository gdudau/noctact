import { spectrum } from './fft.mjs'
import { length, opening, print } from './print.mjs'

const size = 4096
// About -60 dB. The noise of a tape is louder.
const quiet = 33
// The sound stays flat at the top for about a quarter of a millisecond.
const flat = .000227
const loud = 16000
const lowest = 13000, highest = 20300

/** Where the high notes end at once, and by how many decibels. MP3 cuts them like this, music does not.
 * @param {Float64Array} power @param {number} rate */
function cliff(power,rate) {
  const level = Array.from(power,value=>10*Math.log10(value+1e-14))
  const mean = (from,to)=>{
    const part = level.slice(Math.floor(from*size/rate),Math.floor(to*size/rate))
    return part.reduce((sum,value)=>sum+value,0)/part.length
  }
  let cut = 0, drop = 0
  for (let at=lowest;at<=Math.min(highest,rate/2-700);at+=100) {
    const fall = mean(at-500,at)-mean(at+200,at+700)
    if (fall>drop) [cut,drop] = [at,fall]
  }
  return {cut,drop}
}

/** Hears a whole track once, as interleaved 16-bit samples, without keeping it in memory.
 * @param {number} rate @param {number} channels @param {number} duration */
export function createInspector(rate,channels,duration) {
  const long = Math.max(3,Math.round(rate*flat)), pane = Math.round(rate/10), hop = Math.round(rate/2)
  const runs = new Int32Array(channels), signs = new Int32Array(channels)
  let peak = 0, clipped = 0, count = 0
  let top = 0, still = 0, start = -1, middle = 0, middleAt = 0
  const measure = spectrum(size), frame = new Float64Array(size), power = new Float64Array(size/2)
  let frames = 0
  // The excerpt for the fingerprint keeps one sample out of many, each the mean of its group.
  const group = Math.max(1,Math.round(rate/5512)), slow = rate/group
  const from = Math.round(opening(duration)*rate)
  const excerpt = new Float32Array(Math.ceil(length*slow))
  let sum = 0, inside = 0, kept = 0

  function close(channel) {
    if (runs[channel]>=long) clipped++
    runs[channel] = 0
  }
  function pause() {
    if (top>=quiet) {
      if (start<0) start = still
      else if (still>middle) [middle,middleAt] = [still,Math.round(count/pane)-1-still]
      still = 0
    } else still++
    top = 0
  }
  /** @param {Int16Array} samples whole frames only */
  function feed(samples) {
    for (let i=0;i<samples.length;i+=channels) {
      let mix = 0
      for (let channel=0;channel<channels;channel++) {
        const sample = samples[i+channel], size = Math.abs(sample)
        mix += sample
        if (size>top) top = size
        if (size>peak+1) {
          // A higher top: what was flat below it was not clipping.
          clipped = 0
          runs.fill(0)
        }
        if (size>peak) peak = size
        const sign = sample<0 ? -1 : 1
        if (size>=peak-1 && size>=loud) {
          if (signs[channel]!==sign) close(channel)
          signs[channel] = sign
          runs[channel]++
        } else if (runs[channel]) close(channel)
      }
      const place = count%hop
      if (place<size) {
        frame[place] = samples[i]/32768
        if (place===size-1) {
          const sizes = measure(frame)
          for (let k=0;k<size/2;k++) power[k] += sizes[k]**2
          frames++
        }
      }
      if (count>=from && kept<excerpt.length) {
        sum += mix/channels
        if (++inside===group) {
          excerpt[kept++] = sum/group
          sum = inside = 0
        }
      }
      if (++count%pane===0) pause()
    }
  }
  function result() {
    for (let channel=0;channel<channels;channel++) close(channel)
    const seconds = count/rate
    return {seconds,clipped:seconds ? clipped/(seconds/60) : 0,
      // A silent file has only a beginning.
      start:(start<0 ? still : start)/10,middle:middle/10,middleAt:middleAt/10,end:start<0 ? 0 : still/10,
      ...cliff(power.map(value=>value/Math.max(1,frames)/(size*size/16)),rate),print:print(excerpt.subarray(0,kept),slow)}
  }
  return {feed,result}
}
