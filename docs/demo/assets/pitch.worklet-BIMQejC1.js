// Runs on the audio thread, and the tests import it as a plain module.
// Changes the key of a stream without changing its length. The sound is read from a short delay line a
// little slower or faster than it is written. When the reader drifts too far it moves to a place that
// sounds the same, so a small change of tempo needs only one or two joins in a second.
const taps = 16
const phases = 1024
const half = taps/2
// Seconds. The shortest delay leaves room for a whole join, and the middle is what every deck waits.
export const nearest = .012
export const farthest = .042
export const middle = (nearest+farthest)/2
const joining = .011
const shortest = .003
const longest = .026
// How often a better place is looked for, and how coarse the first pass is.
const pace = .0027
const coarse = 6

function kernel() {
  const table = new Float32Array((phases+1)*taps)
  for (let phase=0;phase<=phases;phase++) {
    let sum = 0
    for (let tap=0;tap<taps;tap++) {
      const x = tap-half+1-phase/phases
      const window = Math.abs(x)<half ? .42+.5*Math.cos(Math.PI*x/half)+.08*Math.cos(2*Math.PI*x/half) : 0
      sum += table[phase*taps+tap] = window*(x ? Math.sin(Math.PI*x)/(Math.PI*x) : 1)
    }
    for (let tap=0;tap<taps;tap++) table[phase*taps+tap] /= sum
  }
  return table
}

export function createPitch(rate) {
  const size = 2**Math.ceil(Math.log2(rate*.2)), mask = size-1
  const lines = [new Float32Array(size),new Float32Array(size)], mono = new Float32Array(size)
  const table = kernel()
  const [low,high,centre,join,least,most,wait] = [nearest,farthest,middle,joining,shortest,longest,pace].map(s=>Math.round(s*rate))
  let written = size
  let delay = centre
  // The place being left during a join, as a second delay.
  let old = 0
  let left = 0
  let blend = false
  let idle = 0
  let silent = size

  function read(line,back) {
    const at = written-back, whole = Math.floor(at)
    const phase = Math.round((at-whole)*phases)*taps
    if (!phase) return line[whole&mask]
    let sum = 0
    for (let tap=0;tap<taps;tap++) sum += line[(whole+tap-half+1)&mask]*table[phase+tap]
    return sum
  }
  // How alike the sound is around the two delays, from -1 to 1.
  function alike(other,step) {
    const a = Math.floor(written-delay), b = Math.floor(written-other)
    let ab = 0, aa = 1e-9, bb = 1e-9
    for (let i=-join;i<join;i+=step) {
      const x = mono[(a+i)&mask], y = mono[(b+i)&mask]
      ab += x*y
      aa += x*x
      bb += y*y
    }
    return ab/Math.sqrt(aa*bb)
  }
  function search(from,to) {
    let best = from, score = -2
    for (let other=from;other<=to;other+=coarse) {
      const value = alike(other,coarse)
      if (value>score) [best,score] = [other,value]
    }
    const middle = best
    score = -2
    for (let other=Math.max(from,middle-coarse);other<=Math.min(to,middle+coarse);other++) {
      const value = alike(other,2)
      if (value>score) [best,score] = [other,value]
    }
    return {best,score}
  }
  function consider(speed) {
    const drift = 1-speed
    const still = Math.abs(drift)<1e-4
    const away = delay-centre
    // At the natural key the deck only has to come back to the common delay.
    if (still ? Math.abs(away)<1 : away*drift<=0) return
    const reach = still ? Math.abs(away) : (high-low)/2
    const from = away>0 ? Math.max(low,delay-most) : delay+least, to = away>0 ? delay-least : Math.min(high,delay+most)
    if (to<=from) return
    const {best,score} = still ? {best:centre,score:alike(centre,2)} : search(Math.round(from),Math.round(to))
    // The nearer the end of the line, the less a join may wait for a better place.
    const used = Math.min(1,Math.abs(away)/reach)
    if (score<.995-.6*used**4 && used<.97 && !still) return
    old = delay
    delay = best+(still ? 0 : delay-Math.floor(delay))
    left = join
    blend = score<.5
  }
  // The speed is how fast the sound is read: below one the key goes down.
  function process(input,output,speed) {
    const frames = output[0].length
    const stereo = input[1]??input[0]
    // After a pause every track starts from the same delay, and a stopped deck costs nothing.
    if (input.every(line=>line.every(sample=>!sample))) silent += frames
    else silent = 0
    if (silent>=size/2) {
      delay = centre
      left = 0
      for (const line of [...lines,mono]) line.fill(0)
      for (const line of output) line.fill(0)
      return
    }
    for (let i=0;i<frames;i++) {
      const at = written&mask
      lines[0][at] = input[0]?.[i]??0
      lines[1][at] = stereo?.[i]??0
      mono[at] = lines[0][at]+lines[1][at]
      written++
      if (left) {
        const x = 1-left/join, inside = blend ? Math.sin(x*Math.PI/2) : .5-.5*Math.cos(x*Math.PI)
        const outside = blend ? Math.cos(x*Math.PI/2) : 1-inside
        for (let c=0;c<output.length;c++) output[c][i] = read(lines[c],delay)*inside+read(lines[c],old)*outside
        old += 1-speed
        left--
      } else for (let c=0;c<output.length;c++) output[c][i] = read(lines[c],delay)
      delay += 1-speed
      if (!left && ++idle>=wait) {
        idle = 0
        consider(speed)
      }
    }
  }
  return {process,get delay() {return delay/rate}}
}

if (globalThis.registerProcessor) registerProcessor('deckforge-pitch',class extends AudioWorkletProcessor {
  static parameterDescriptors = [{name:'speed',defaultValue:1,minValue:.25,maxValue:4,automationRate:'k-rate'}]
  pitch = createPitch(sampleRate)
  process([input],[output],{speed}) {
    this.pitch.process(input,output,speed[0])
    return true
  }
})
