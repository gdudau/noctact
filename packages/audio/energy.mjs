import { spectrum } from './fft.mjs'

const size = 512
const step = size/2
// Limits of the nine bands, in Hz.
const edges = [40,100,200,400,800,1400,2200,3200,4400,5900]
const bands = edges.length-1
// Fitted on 38 tracks from ambient to drum & bass, against a provisional order. Volume does not count, because
// modern masters are loud whatever the music. Checked on 31 tracks with separate notes, two that clearly differ come
// in the right order about five times out of six, so this is an estimate that the DJ can correct.
const centre = 6.4
const weights = {middle:[.34,12.19],high:[-.366,9.55],air:[3.37,-1.2]}

// How lively a track sounds, from 1 to 10: how fast the middle of the spectrum changes and how bright it is.
/** @param {Int16Array} samples mono, from the main part of the track @param {number} rate */
export function energy(samples,rate) {
  let power = 0
  for (const value of samples) power += value*value
  const level = Math.sqrt(power/samples.length)
  // Silence and very short sounds have no energy to speak of.
  if (!(level>1) || samples.length<rate*6) return null
  const count = Math.floor((samples.length-size)/step)+1
  const place = Array.from({length:size/2},(_,k)=>edges.findIndex(edge=>k*rate/size<edge)-1)
  const frame = new Float64Array(size), measure = spectrum(size)
  const parts = new Float64Array(count*bands), mean = new Float64Array(bands)
  for (let n=0;n<count;n++) {
    for (let i=0;i<size;i++) frame[i] = samples[n*step+i]/level
    const heard = measure(frame)
    for (let k=1;k<size/2;k++) if (place[k]>=0) parts[n*bands+place[k]] += heard[k]
    for (let band=0;band<bands;band++) mean[band] += parts[n*bands+band]/count
  }
  const total = mean.reduce((sum,value)=>sum+value,0)
  // The ear compares levels by ratio, so the changes are counted on a logarithmic scale.
  const loud = value=>Math.log10(value/total*1000+1)
  const changes = new Float64Array(bands)
  for (let n=1;n<count;n++) for (let band=0;band<bands;band++) {
    const at = n*bands+band
    changes[band] += Math.max(0,loud(parts[at])-loud(parts[at-bands]))/count*rate/step
  }
  const sum = (from,to)=>changes.subarray(from,to).reduce((all,value)=>all+value,0)
  const found = {middle:sum(2,6),high:sum(6,9),air:Math.log10(mean[8]/total+1e-6)}
  const result = Object.entries(weights).reduce((all,[name,[weight,usual]])=>all+weight*(found[name]-usual),centre)
  return Math.round(10*Math.max(1,Math.min(10,result)))/10
}
