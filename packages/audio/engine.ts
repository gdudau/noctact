import { createRack } from './rack.ts'
import { createKeyLock } from './keyLock.ts'
import { createSeam } from './seam.ts'
import { createRoll } from './roll.ts'
import { cutoffs } from './filter.mjs'
import { createBass, shelf } from './bass.ts'
import { openFile } from './exact.mjs'
import { createGlide } from './glide.ts'
import { createCue, type Sink } from './cue.ts'
import { createLimiter } from './limiter.ts'
import { keepPlaying } from './steady.ts'

export const frequencies = {high:10000,upper:3200,mid:1000,lower:320,low:100}
export type Band = keyof typeof frequencies

type Modules = { pitch?: Promise<void>, loop?: Promise<void> }

function channel(ctx: AudioContext, target: AudioNode, loading: Modules) {
  const media = new Audio()
  media.preload = 'metadata'
  const source = ctx.createMediaElementSource(media)
  const filter = (type: BiquadFilterType, frequency: number) =>
    new BiquadFilterNode(ctx, { type, frequency })
  const eq = {
    low: filter('lowshelf', frequencies.low),
    lower: filter('peaking', frequencies.lower),
    mid: filter('peaking', frequencies.mid),
    upper: filter('peaking', frequencies.upper),
    high: filter('highshelf', frequencies.high)
  }
  const lowpass = filter('lowpass',ctx.sampleRate/2)
  const highpass = filter('highpass',0)
  function sweep(value:number) {
    const hz = cutoffs(value,ctx.sampleRate)
    lowpass.frequency.setTargetAtTime(hz.low,ctx.currentTime,.012)
    highpass.frequency.setTargetAtTime(hz.high,ctx.currentTime,.012)
  }
  const volume = new GainNode(ctx, { gain: .8 })
  const fade = ctx.createGain()
  const meter = new AnalyserNode(ctx, { fftSize: 512 })
  const trim = ctx.createGain()
  // Loops repeat the sound of the file itself, so the key lock hears them as if the track had no end.
  const seam = createSeam(ctx,media,source,loading.loop)
  const key = createKeyLock(ctx,media,seam.output,loading.pitch)
  const roll = createRoll(ctx,key.output,trim)
  trim.connect(eq.low).connect(eq.lower).connect(eq.mid).connect(eq.upper).connect(eq.high)
    .connect(lowpass).connect(highpass)
  // The headphone tap sits before the fader, so a closed channel can still be heard.
  const post = ctx.createGain()
  const pfl = new GainNode(ctx, { gain: 0 })
  const fx = createRack(ctx,highpass,post)
  // Only AutoMix moves this filter. The headphones keep the whole sound.
  const bass = new BiquadFilterNode(ctx, { ...shelf, gain: 0 })
  post.connect(bass).connect(volume)
  post.connect(pfl)
  volume.connect(meter).connect(fade).connect(target)
  return { media, seam, key, roll, trim, eq, fx, sweep, volume, fade, meter, pfl, bass }
}

// The addresses of the modules that keep the key and repeat the loops on the audio thread.
export function createEngine(pitch?: string, loop?: string) {
  const ctx = new AudioContext({ latencyHint: 'interactive' })
  const master = new GainNode(ctx, { gain: .75 })
  const meter = new AnalyserNode(ctx, { fftSize: 2048 })
  const mix = ctx.createGain()
  mix.connect(master)
  master.connect(meter)
  // The recorder listens here: exactly what the speakers receive, without the headphones.
  const output = createLimiter(ctx, master, ctx.destination)
  const load = (address?: string) => address ? ctx.audioWorklet?.addModule(address) : undefined
  const loading = { pitch: load(pitch), loop: load(loop) }
  const channels = [channel(ctx, mix, loading), channel(ctx, mix, loading)]
  keepPlaying(channels.map(({ media }) => media), navigator.mediaDevices)
  const cue = createCue(ctx, mix, channels.map(({ pfl }) => pfl))
  function adjust(param: AudioParam, value: number) {
    param.setTargetAtTime(value, ctx.currentTime, .008)
  }
  function trim(index: number, decibels: number, gentle = false) {
    channels[index].trim.gain.setTargetAtTime(10**(decibels/20), ctx.currentTime, gentle ? .5 : .008)
  }
  const glide = createGlide(ctx, channels.map(({ fade }) => fade.gain))
  const crossfade = glide.place
  const bass = createBass(ctx, channels.map(({ bass }) => bass.gain))
  crossfade(0)
  // Losing the speaker output suspends the whole context, and a new output does not restart it.
  function awaken() {
    if (ctx.state !== 'suspended' || channels.every(({ media }) => media.paused)) return
    ctx.resume().catch(() => { /* The next output change or play tries again. */ })
  }
  ctx.addEventListener('statechange', awaken)
  // A file still being opened is forgotten when the deck gets something else.
  const opening: ((() => void) | undefined)[] = []
  return {
    channels, adjust, trim, crossfade, glide, bass, mix, master, output, meter, cue,
    // An empty identifier follows the default output of the system.
    route: async (id: string) => {
      const sink = ctx as Sink
      if (sink.setSinkId) await sink.setSinkId(id)
      awaken()
    },
    async play(index: number) {
      await ctx.resume()
      await channels[index].media.play()
    },
    // An address is played as it is. A chosen file, or one on a tablet, gets a new one.
    open(index: number, from: string | File) {
      const { media } = channels[index]
      if (typeof from === 'string' && !from.startsWith('https:')) media.src = from
      else opening[index] = openFile(from, (url: string) => { media.src = url })
    },
    release(index: number) {
      opening[index]?.()
      const media = channels[index].media
      channels[index].fx.clear()
      channels[index].roll.stop()
      media.pause()
      const url = media.src
      media.removeAttribute('src')
      media.load()
      if (url.startsWith('blob:')) URL.revokeObjectURL(url)
    }
  }
}

export type Engine = ReturnType<typeof createEngine>
