// The piece holds the sound around the hand and begins at its second "from".
// Short overlapping grains follow the pointer, including backwards movement.
export function scratchGrain(ctx, output, piece, position, velocity) {
  const speed = Math.min(4,Math.abs(velocity))
  if (speed<.04) return
  const {data:samples,rate,from} = piece
  const scale = samples instanceof Int16Array ? 1/32768 : 1
  const frames = Math.ceil(rate*.045*speed)
  const buffer = ctx.createBuffer(1,frames,rate)
  const data = buffer.getChannelData(0)
  const start = Math.round((position-from)*rate)
  for (let i=0;i<frames;i++) data[i] = (samples[start+i*Math.sign(velocity)] ?? 0)*scale
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.playbackRate.value = speed
  const volume = ctx.createGain()
  const t = ctx.currentTime
  volume.gain.setValueAtTime(0,t)
  volume.gain.linearRampToValueAtTime(.42,t+.006)
  volume.gain.linearRampToValueAtTime(0,t+.045)
  source.connect(volume).connect(output)
  source.start(t)
  return source
}
