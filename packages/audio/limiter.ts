// A steep compressor acts as the last stage before the sound card.
export const threshold = -2
const ratio = 20

// Web Audio adds automatic makeup gain. The returned factor cancels it below the threshold.
export function compensation() {
  return 10**(.6*threshold*(1-1/ratio)/20)
}

export function createLimiter(ctx:BaseAudioContext,input:AudioNode,output:AudioNode) {
  const compressor = new DynamicsCompressorNode(ctx,{
    threshold,ratio,knee:0,attack:.001,release:.12
  })
  const trim = new GainNode(ctx,{gain:compensation()})
  input.connect(compressor).connect(trim).connect(output)
  return trim
}
