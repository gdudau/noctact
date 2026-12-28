import { remembered } from './loop.worklet.js'

export type Part = {start:number,end:number}
type Held = {part:Part,rate:number,from:number,length:number,low:number,high:number,tail:number}
// The memory is a little longer than the promise, and a join needs the sound before the start too.
const room = .02
const before = .01
const pace = 40
const samples = 9
const middle = (values:number[])=>[...values].sort((a,b)=>a-b)[values.length>>1]

// Knows which part of the track the memory holds, and which part is heard from it.
// Times of the track are in its own seconds. The clock of the context is in real ones.
export function createHold(ctx:BaseAudioContext,media:HTMLMediaElement,source:AudioNode,loading?:Promise<void>) {
  const output = ctx.createGain()
  source.connect(output)
  let node:AudioWorkletNode|undefined
  let held:Held|undefined
  // From here on the track was played without a jump, a pause or another speed.
  let since:number|undefined
  // The moment when the start of the track would have been heard. One reading is only good to a few milliseconds.
  let origins:number[] = []

  const origin = ()=>ctx.currentTime-media.currentTime/media.playbackRate
  function restart(time?:number) {
    since = time
    origins = []
  }
  function look() {
    if (media.paused || media.seeking || held) return
    origins.push(origin())
    if (origins.length>samples) origins.shift()
  }
  loading?.then(()=>{
    node = new AudioWorkletNode(ctx,'deckforge-loop',{channelCount:2,channelCountMode:'explicit',outputChannelCount:[2]})
    source.disconnect(output)
    source.connect(node).connect(output)
    setInterval(look,pace)
  }).catch(()=>{ /* Loops then only move the track back, as in a page saved as one file. */ })

  const fits = ({start,end}:Part)=>(end-start)/media.playbackRate<=remembered-room
  function ready(part:Part) {
    return !!node && !media.paused && !media.seeking && since!==undefined && origins.length>2 && fits(part) &&
      since<=Math.max(room,part.start-before) && media.currentTime-part.start<(remembered-room)*media.playbackRate
  }
  function send(next:Held) {
    held = next
    const hz = ctx.sampleRate
    node!.port.postMessage({tail:next.tail*hz,length:next.length*hz,from:next.from*hz})
  }
  function place() {
    if (!held) return media.currentTime
    const turn = (ctx.currentTime-held.from)/held.length
    return held.part.start+(turn-Math.floor(turn))*(held.part.end-held.part.start)
  }
  // A smaller part of what already repeats is cut from the same memory, and the rhythm goes on.
  function trim(part:Part) {
    if (!held || part.start<held.low || part.end>held.high) return false
    const {rate,low,high} = held, length = (part.end-part.start)/rate
    const from = ctx.currentTime-(place()-part.start)/rate
    send({part,rate,length,low,high,from,tail:held.tail+(part.end-held.part.end)/rate})
    return true
  }
  function hold(part:Part) {
    if (held) return trim(part)
    if (!ready(part)) return false
    const rate = media.playbackRate, length = (part.end-part.start)/rate
    // On a whole frame, so the memory and the track are the same sound until the join.
    const tail = Math.round((middle(origins)+part.end/rate)*ctx.sampleRate)/ctx.sampleRate
    send({part,rate,length,tail,from:tail-length,low:Math.max(0,since!+before),high:part.end})
    return true
  }
  function release() {
    if (!held) return
    held = undefined
    node!.port.postMessage(null)
    restart(media.currentTime+before)
  }
  return {output,fits,ready,hold,release,restart,place,
    get able() {return !!node},
    get known() {return since!==undefined},
    get held() {return held},
    // How many times the part has begun again since it was held.
    turns:()=>held ? Math.floor((ctx.currentTime-held.from)/held.length) : 0}
}
