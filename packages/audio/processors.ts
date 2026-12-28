import type { Effect } from './fxSettings.ts'

function impulse(ctx:AudioContext) {
  const size = Math.round(ctx.sampleRate*2.2)
  const buffer = ctx.createBuffer(2,size,ctx.sampleRate)
  for (let side=0;side<2;side++) {
    const data = buffer.getChannelData(side)
    for (let i=0;i<size;i++) {
      data[i] = (2*Math.random()-1)*(1-i/size)**3
    }
  }
  return buffer
}

export function processor(ctx:AudioContext,kind:Effect) {
  const nodes:AudioNode[] = []
  function keep<T extends AudioNode>(node:T) {
    nodes.push(node)
    return node
  }
  let oscillator:OscillatorNode | undefined
  function dispose() {
    oscillator?.stop()
    for (const node of nodes) node.disconnect()
  }
  if (kind==='Reverb') {
    const convolver = keep(ctx.createConvolver())
    convolver.buffer = impulse(ctx)
    const tone = keep(ctx.createBiquadFilter())
    tone.type = 'lowpass'
    convolver.connect(tone)
    return {input:convolver,output:tone,control:tone.frequency,dispose}
  }

  const delay = keep(ctx.createDelay(kind==='Flanger' ? .02 : 2))
  if (kind==='Flanger') {
    delay.delayTime.value = .0035
    oscillator = keep(ctx.createOscillator())
    const depth = keep(ctx.createGain())
    depth.gain.value = .0028
    oscillator.connect(depth).connect(delay.delayTime)
    oscillator.start()
    return {input:delay,output:delay,control:oscillator.frequency,dispose}
  }
  if (kind==='Echo') {
    const feedback = keep(ctx.createGain())
    feedback.gain.value = .46
    const damping = keep(ctx.createBiquadFilter())
    damping.type = 'lowpass'
    damping.frequency.value = 4600
    damping.Q.value = -3
    delay.connect(damping).connect(feedback).connect(delay)
  }
  return {input:delay,output:delay,control:delay.delayTime,dispose}
}
