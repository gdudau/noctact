import { spectrum } from './fft.mjs'
import { code } from './harmony.mjs'

const size = 8192
const fine = 10
const slots = 12*fine
// How much each step above the tonic is heard, after Temperley, Kostka and Payne.
const major = [.748,.06,.488,.082,.67,.46,.096,.715,.104,.366,.057,.4]
const minor = [.712,.084,.474,.618,.049,.46,.105,.747,.404,.067,.133,.33]
const least = .6

function match(chroma,profile,tonic) {
  const mean = list=>list.reduce((sum,value)=>sum+value,0)/12
  const a = mean(chroma), b = mean(profile)
  let both = 0, x = 0, y = 0
  for (let i=0;i<12;i++) {
    const p = chroma[(i+tonic)%12]-a, q = profile[i]-b
    both += p*q
    x += p*p
    y += q*q
  }
  return x && y ? both/Math.sqrt(x*y) : 0
}

// Recordings are not always tuned to 440 Hz. The strongest common offset becomes the centre of the notes.
function fold(circle) {
  let x = 0, y = 0
  for (let i=0;i<slots;i++) {
    x += circle[i]*Math.cos(2*Math.PI*i/fine)
    y += circle[i]*Math.sin(2*Math.PI*i/fine)
  }
  const best = Math.atan2(y,x)/2/Math.PI*fine
  const chroma = new Array(12).fill(0)
  for (let i=0;i<slots;i++) {
    const place = (i-best+slots)/fine
    chroma[Math.round(place)%12] += circle[i]*Math.cos(Math.PI*(place-Math.round(place)))**2
  }
  return chroma
}

// Listens to mono samples as they arrive, so a track never has to be held in memory.
export function createKeyFinder(rate=12000) {
  const measure = spectrum(size)
  const frame = new Float64Array(size)
  const circle = new Float64Array(slots)
  const low = Math.ceil(60*size/rate), high = Math.floor(1000*size/rate)
  let filled = 0
  function hear() {
    const power = measure(frame)
    const notes = []
    let sum = 0
    for (let i=low;i<high;i++) {
      const [left,here,right] = [power[i-1],power[i],power[i+1]]
      if (here<=left || here<right) continue
      // Drums spread over all bins. A note stands well above the bins around it.
      let around = 0
      for (let j=4;j<10;j++) around += power[Math.max(0,i-j)]+power[i+j]
      if (here<around/12*5) continue
      const bin = i+(right-left)/2/(2*here-left-right)
      const strength = Math.sqrt(here)
      notes.push([Math.log2(bin*rate/size/261.6256)*slots,strength])
      sum += strength
    }
    if (!sum) return
    for (const [at,strength] of notes) circle[((Math.round(at)%slots)+slots)%slots] += strength/sum
  }
  /** @param {ArrayLike<number>} samples */
  function feed(samples) {
    for (let i=0;i<samples.length;i++) {
      frame[filled++] = samples[i]
      if (filled<size) continue
      hear()
      filled = 0
    }
  }
  // Undefined when the notes do not point to a key, for example in a drum track.
  function result() {
    const chroma = fold(circle)
    // A tuned kick alone is a note or two, not a key.
    const loudest = Math.max(...chroma)
    if (chroma.filter(value=>value>loudest*.15).length<4) return
    let best = {score:least,key:/** @type {string|undefined} */(undefined)}
    for (let tonic=0;tonic<12;tonic++) {
      for (const [profile,dark] of /** @type {const} */([[major,false],[minor,true]])) {
        const score = match(chroma,profile,tonic)
        if (score>best.score) best = {score,key:code(tonic,dark)}
      }
    }
    return best.key
  }
  return {feed,result}
}
