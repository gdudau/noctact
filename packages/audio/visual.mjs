import { createBands } from './bands.mjs'

export function rotationDelta(from, to) {
  return Math.atan2(Math.sin(to-from), Math.cos(to-from))
}

export function sampleTime(now, fraction, span, rate) {
  return now + (fraction - .5) * span * rate
}

export function clampTime(time, duration) {
  return Math.max(0, Math.min(time, duration))
}

// The player and the decoder do not always agree about the length of a file. The pieces follow the clock
// of the player, or else the beats would slowly leave their place.
export function envelope(audio, seconds = audio.duration) {
  const count = Math.min(262144, Math.ceil(seconds * 120))
  const peaks = new Uint8Array(count)
  for (let channel = 0; channel < audio.numberOfChannels; channel++) {
    const data = audio.getChannelData(channel)
    const length = data.length*seconds/audio.duration
    for (let i=0; i<data.length; i++) {
      const index = Math.min(count-1, Math.floor(i*count/length))
      peaks[index] = Math.max(peaks[index], Math.min(128, Math.abs(data[i])*128))
    }
  }
  return peaks
}

export function colours(samples, count, rate, seconds = samples.length/rate) {
  const bands = createBands(count, rate)
  for (let i=0; i<samples.length; i++) bands.feed(samples[i], Math.min(count-1, Math.floor(i*count/(seconds*rate))))
  return bands.result()
}
