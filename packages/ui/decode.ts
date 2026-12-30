import type { AudioFile } from '../sources/local'
import type { Analysis } from './useWave'
import { measure } from '../audio/loudness.mjs'
import { createKeyFinder } from '../audio/key.mjs'
import { createTones } from '../audio/tones.mjs'
import { colours, envelope } from '../audio/visual.mjs'

// Where there is no FFmpeg the whole track is decoded in memory, one at a time, so it has limits.
let queue = Promise.resolve()
// The page answers between two pieces, so a tablet does not freeze while the notes are followed.
const piece = 10

export async function decode(file:AudioFile, seconds:number, signal:AbortSignal) {
  if (file.size > 64*1024*1024 || seconds > 600) return
  let result:Analysis | undefined
  queue = queue.then(async () => {
    if (signal.aborted) return
    const ctx = new OfflineAudioContext(1,1,12000)
    const data = await file.arrayBuffer()
    if (signal.aborted) return
    const audio = await ctx.decodeAudioData(data)
    if (signal.aborted) return
    const channels = Array.from({length:audio.numberOfChannels},(_,i)=>audio.getChannelData(i))
    const finder = createKeyFinder(audio.sampleRate)
    const mono = channels.length>1 ? channels[0].map((value,i)=>value+channels[1][i]) : channels[0]
    const tones = createTones(audio.sampleRate), step = piece*audio.sampleRate
    for (let at=0;at<mono.length;at+=step) {
      const part = mono.subarray(at,at+step)
      finder.feed(part)
      tones.feed(part)
      await new Promise(done=>setTimeout(done))
      if (signal.aborted) return
    }
    const peaks = envelope(audio,seconds)
    result = {peaks,bands:colours(mono,peaks.length,audio.sampleRate,seconds),tones:tones.result(),level:measure(channels,audio.sampleRate),key:finder.result()}
  }).catch(() => {})
  await queue
  return result
}
