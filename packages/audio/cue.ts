import { gains } from './curve.mjs'
import { createLimiter } from './limiter.ts'

export type Sink = AudioContext & {setSinkId(id:string):Promise<void>}

// Headphones use their own context, because one context plays on a single device.
// Both sources of the blend take the same path, so they stay aligned with each other.
export function createCue(ctx:AudioContext, program:AudioNode, taps:GainNode[]) {
  const own = new GainNode(ctx,{gain:1})
  const main = new GainNode(ctx,{gain:0})
  const volume = new GainNode(ctx,{gain:.5})
  const output = new GainNode(ctx,{gain:1})
  for (const tap of taps) tap.connect(own)
  program.connect(main)
  own.connect(volume)
  main.connect(volume)
  createLimiter(ctx,volume,output)
  let player:Sink|undefined
  let turn = 0
  const set = (param:AudioParam,value:number)=>param.setTargetAtTime(value,ctx.currentTime,.008)
  function close() {
    turn++
    if (!player) return
    output.disconnect()
    void player.close()
    player = undefined
  }
  async function open(id:string) {
    close()
    const mine = turn
    const next = new AudioContext({latencyHint:'interactive'}) as Sink
    try {
      await next.setSinkId(id)
      if (mine!==turn) return void next.close()
      const stream = new MediaStreamAudioDestinationNode(ctx)
      next.createMediaStreamSource(stream.stream).connect(next.destination)
      output.connect(stream)
      player = next
      await next.resume()
    } catch (error) {
      if (player===next) close()
      else void next.close()
      throw error
    }
  }
  return {
    open, close,
    listen:(index:number,on:boolean)=>set(taps[index].gain,on?1:0),
    // 0 plays only the selected channels, 1 only the program.
    blend(value:number) {
      const [cue,program] = gains(value*2-1)
      set(own.gain,cue)
      set(main.gain,program)
    },
    level:(value:number)=>set(volume.gain,value)
  }
}

// Two short notes identify an output without touching the mix.
export async function chime(id:string) {
  const ctx = new AudioContext() as Sink
  try {
    await ctx.setSinkId(id)
    const volume = new GainNode(ctx,{gain:0})
    volume.connect(ctx.destination)
    const start = ctx.currentTime+.1
    for (const [i,frequency] of [660,880].entries()) {
      const note = new OscillatorNode(ctx,{frequency})
      const at = start+i*.25
      volume.gain.setTargetAtTime(.15,at,.01)
      volume.gain.setTargetAtTime(0,at+.16,.02)
      note.connect(volume)
      note.start(at)
      note.stop(at+.25)
    }
    await ctx.resume()
    await new Promise(done=>setTimeout(done,900))
  } finally {void ctx.close()}
}
