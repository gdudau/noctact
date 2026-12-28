// How much bass, middle and treble each piece of a waveform holds, measured while the samples arrive.
// Treble is weaker than bass in almost any music, so each band has its own weight before they are compared.
const edges = [200,2000]
const weights = [1,1.7,4]

/** @param {number} count @param {number} rate */
export function createBands(count,rate) {
  const energy = new Float32Array(count*3)
  const [low,high] = edges.map(hz=>1-Math.exp(-2*Math.PI*hz/rate))
  // Two equal steps in a row separate the bands better than one.
  let a = 0, b = 0, c = 0, d = 0
  return {
    /** @param {number} sample @param {number} bin */
    feed(sample,bin) {
      a += low*(sample-a)
      b += low*(a-b)
      c += high*(sample-c)
      d += high*(c-d)
      const at = bin*3
      energy[at] += b*b
      energy[at+1] += (d-b)*(d-b)
      energy[at+2] += (sample-d)*(sample-d)
    },
    // The strongest band of each piece is 255. Silence stays zero.
    result() {
      const bands = new Uint8Array(count*3)
      for (let at=0;at<bands.length;at+=3) {
        const parts = weights.map((weight,i)=>weight*Math.sqrt(energy[at+i]))
        const most = Math.max(...parts)
        if (most>0) parts.forEach((part,i)=>{bands[at+i] = Math.round(255*part/most)})
      }
      return bands
    }
  }
}

const steps = 8
// One colour for each band, and the mixtures between them. On a dark background a mixture is as bright as
// its colours. On a light one a brighter mixture would fade into the paper and an average would turn grey,
// so there the main band keeps most of its own colour.
/** @param {string[]} inks @param {boolean} [light] @returns {(low:number,mid:number,high:number)=>string} */
export function createTint(inks,light=false) {
  const parts = inks.map(hex=>[1,3,5].map(at=>parseInt(hex.slice(at,at+2),16)))
  const cache = new Map()
  return (low,mid,high)=>{
    const levels = [low,mid,high].map(value=>Math.round(value/255*steps))
    const name = levels.join()
    let color = cache.get(name)
    if (!color) {
      // A power keeps the colour of the main band clear.
      const shares = levels.map(level=>(level/steps)**(light ? 6 : 2))
      const mixed = [0,1,2].map(i=>shares.reduce((sum,share,k)=>sum+share*parts[k][i],0))
      const scale = light ? 1/Math.max(shares[0]+shares[1]+shares[2],1e-6) : 255/Math.max(...mixed,1)
      color = 'rgb('+mixed.map(value=>Math.round(value*scale)).join(' ')+')'
      cache.set(name,color)
    }
    return color
  }
}
