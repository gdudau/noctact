// Runs on the audio thread, and the tests import it as a plain module.
// Remembers what a deck has just played and repeats a part of it, exact to the sample. The rest of
// the time the sound passes unchanged and without any delay.
export const remembered = 20
const fading = .008

export function createLoop(rate) {
  const size = 2**Math.ceil(Math.log2(rate*remembered)), mask = size-1
  const fade = Math.round(fading*rate)
  const lines = [new Float32Array(size),new Float32Array(size)]
  // Undefined means that the track itself is heard.
  let voice, old
  let left = 0
  // While a part repeats, nothing after it is written, so a shorter loop can still be cut from it.
  let full = 0

  // How alike two places of the memory are, from 0 to 1.
  function alike(a,b) {
    let ab = 0, aa = 1e-12, bb = 1e-12
    for (let i=0;i<2*fade;i++) {
      const x = lines[0][(a+i)&mask], y = lines[0][(b+i)&mask]
      ab += x*y
      aa += x*x
      bb += y*y
    }
    return Math.max(0,ab/Math.sqrt(aa*bb))
  }
  // Two alike sounds are added as they are, and two different ones keep their power.
  const level = (x,same)=>1/Math.sqrt(x*x+(1-x)*(1-x)+2*same*x*(1-x))
  const smooth = x=>.5-.5*Math.cos(Math.PI*x)
  function read(one,c,live) {
    if (!one) return live
    const {phase,length,start} = one, at = Math.round(start+phase), line = lines[c]
    const rest = length-phase
    if (rest>fade) return line[at&mask]
    // The end of the part turns into the sound that came just before its start.
    // They are compared only now, because the end may have been still to come when the loop was asked for.
    const x = smooth(1-rest/fade)
    one.same ??= alike(Math.round(start+length)-3*fade,Math.round(start)-3*fade)
    return (line[at&mask]*(1-x)+line[Math.round(start+phase-length)&mask]*x)*level(x,one.same)
  }
  function step(one) {
    if (one && ++one.phase>=one.length) one.phase -= one.length
  }
  // The place is rounded only once, in read. Rounded twice it could fall on a frame that is still to be written.
  // All in frames: where the part ends in the memory, its length, and when one of its turns begins.
  function repeat(part,frame) {
    old = voice
    left = fade
    if (!part) return void (voice = undefined)
    const {tail,length,from} = part
    full = voice ? Math.max(full,tail) : tail
    const phase = (((frame-from)%length)+length)%length
    voice = {phase,length,start:tail-length}
  }
  function process(input,output,frame) {
    const frames = output[0].length, stereo = input[1]??input[0]
    for (let i=0;i<frames;i++,frame++) {
      const live = [input[0]?.[i]??0,stereo?.[i]??0]
      if (!voice || frame<full) for (let c=0;c<2;c++) lines[c][frame&mask] = live[c]
      const x = left ? smooth(1-left/fade) : 1
      for (let c=0;c<output.length;c++) {
        const next = read(voice,c,live[c])
        output[c][i] = left ? read(old,c,live[c])*(1-x)+next*x : next
      }
      step(voice)
      if (!left) continue
      step(old)
      left--
    }
  }
  return {repeat,process}
}

if (globalThis.registerProcessor) registerProcessor('deckforge-loop',class extends AudioWorkletProcessor {
  constructor() {
    super()
    this.loop = createLoop(sampleRate)
    this.port.onmessage = ({data})=>this.loop.repeat(data,currentFrame)
  }
  process([input],[output]) {
    this.loop.process(input,output,currentFrame)
    return true
  }
})
