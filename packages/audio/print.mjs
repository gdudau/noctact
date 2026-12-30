import { spectrum } from './fft.mjs'

const size = 2048
const step = .1
const bands = 33
const lowest = 300, highest = 2000
// How far the two copies may be shifted, in steps: some files begin with a longer silence.
const reach = 30
const least = 100
const taste = 60
export const length = 42
// The same recording stays under .23, even from an MP3 of 128 kb/s. Different ones stay above .47.
export const alike = .35

// Where the excerpt begins. It changes smoothly with the duration, so two copies of almost the same length agree.
export const opening = seconds=>Math.min(30,Math.max(0,(seconds-length)/2))

/** The excerpt as 32 bits every tenth of a second: which bands grew against their neighbour.
 * @param {Float32Array} samples @param {number} rate */
export function print(samples,rate) {
  const measure = spectrum(size), frame = new Float64Array(size)
  const edge = i=>Math.round(lowest*(highest/lowest)**(i/bands)*size/rate)
  const words = []
  let last
  for (let start=0,i=0;start+size<=samples.length;start=Math.round(++i*step*rate)) {
    for (let k=0;k<size;k++) frame[k] = samples[start+k]
    const sizes = measure(frame), power = new Float64Array(bands)
    for (let band=0;band<bands;band++) {
      const from = edge(band), to = Math.max(from+1,edge(band+1))
      for (let k=from;k<to;k++) power[band] += sizes[k]**2
    }
    if (last) {
      let word = 0
      for (let bit=0;bit<32;bit++) if (power[bit]-power[bit+1]>last[bit]-last[bit+1]) word |= 1<<bit
      words.push(word>>>0)
    }
    last = power
  }
  return new Uint32Array(words)
}

function ones(word) {
  word -= word>>>1&0x55555555
  word = (word&0x33333333)+(word>>>2&0x33333333)
  return Math.imul(word+(word>>>4)&0x0f0f0f0f,0x01010101)>>>24
}
/** The share of different bits at the best alignment: 0 for the same sound, about .5 for unrelated ones.
 * @param {Uint32Array} a @param {Uint32Array} b */
export function distance(a,b) {
  let best = 1
  for (let lag=-reach;lag<=reach;lag++) {
    const from = Math.max(0,-lag), to = Math.min(a.length,b.length-lag)
    if (to-from<least) continue
    let wrong = 0, i = from
    for (;i<from+taste;i++) wrong += ones(a[i]^b[i+lag])
    // Most alignments are wrong, and a few seconds are enough to see it.
    if (wrong>taste*32*.44) continue
    for (;i<to;i++) wrong += ones(a[i]^b[i+lag])
    best = Math.min(best,wrong/32/(to-from))
  }
  return best
}
