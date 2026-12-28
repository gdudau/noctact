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

export function envelope(audio) {
  const count = Math.min(262144, Math.ceil(audio.duration * 120))
  const peaks = new Uint8Array(count)
  for (let channel = 0; channel < audio.numberOfChannels; channel++) {
    const data = audio.getChannelData(channel)
    for (let i=0; i<data.length; i++) {
      const index = Math.floor(i*count/data.length)
      peaks[index] = Math.max(peaks[index], Math.min(128, Math.abs(data[i])*128))
    }
  }
  return peaks
}

export function colours(samples, count, rate) {
  const bands = createBands(count, rate)
  for (let i=0; i<samples.length; i++) bands.feed(samples[i], Math.floor(i*count/samples.length))
  return bands.result()
}
