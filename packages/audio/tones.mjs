import { spectrum } from './fft.mjs'

// Which notes are heard over the whole track, in short steps. The bar is looked for in it, because bass
// lines and chords change mostly on the first beat.
const notes = 12
// Twelve bass notes, then twelve of the chords above them.
export const wide = 2*notes
const [bottom,split,top] = [60,250,1000]
// One step lasts about 170 ms and one frame twice as long, whatever the rate is.
export const pace = 2048/12000

/** @param {number} [rate] */
export function createTones(rate=12000) {
  const size = 2**Math.round(Math.log2(rate*2*pace))
  const hop = rate*pace
  const measure = spectrum(size)
  const ring = new Float64Array(size), frame = new Float64Array(size)
  const [low,middle,high] = [bottom,split,top].map(hz=>Math.ceil(hz*size/rate))
  const place = Array.from({length:high},(_,i)=>((Math.round(notes*Math.log2(Math.max(1,i)*rate/size/261.6256))%notes)+notes)%notes)
  const steps = /** @type {Uint8Array[]} */([])
  let heard = 0
  function hear() {
    for (let i=0;i<size;i++) frame[i] = ring[(heard+i)%size]
    const power = measure(frame)
    const step = new Float64Array(wide)
    for (let i=low;i<high;i++) {
      if (power[i]>power[i-1] && power[i]>=power[i+1]) step[(i<middle ? 0 : notes)+place[i]] += Math.sqrt(power[i])
    }
    // Each half is measured against itself, so a loud bass does not hide the chords.
    steps.push(Uint8Array.from(step,(value,i)=>{
      const half = step.subarray(i<notes ? 0 : notes,i<notes ? notes : wide), most = Math.max(...half)
      return most>0 ? Math.round(255*value/most) : 0
    }))
  }
  return {
    /** @param {ArrayLike<number>} samples */
    feed(samples) {
      for (let i=0;i<samples.length;i++) {
        ring[heard++%size] = samples[i]
        // The middle of each frame stands on its step.
        if (heard>=steps.length*hop+size/2) hear()
      }
    },
    result() {
      const all = new Uint8Array(steps.length*wide)
      steps.forEach((step,i)=>all.set(step,i*wide))
      return all
    }
  }
}
