import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRack } from '../packages/audio/rack.ts'
import { parameter } from '../packages/audio/fxSettings.ts'

function param(value=0) {
  return {value,setTargetAtTime(v){this.value=v},cancelScheduledValues(){}}
}
function node() {
  const edges = new Set()
  return {
    edges, gain:param(1), delayTime:param(), frequency:param(), Q:param(),
    start(){this.running=true}, stop(){this.running=false},
    connect(other){edges.add(other);return other},
    disconnect(other){
      if (other) assert.ok(edges.delete(other))
      else edges.clear()
    }
  }
}

function setup() {
  const input=node(), output=node()
  const oscillators=[], delays=[], convolvers=[]
  const ctx = {
    currentTime:1, sampleRate:48000,createGain:node,createBiquadFilter:node,
    createDelay(){const value=node();delays.push(value);return value},
    createOscillator(){const value=node();oscillators.push(value);return value},
    createConvolver(){const value=node();convolvers.push(value);return value},
    createBuffer(channels,size){
      const samples=Array.from({length:channels},()=>new Float32Array(size))
      return {getChannelData:i=>samples[i]}
    }
  }
  const rack=createRack(ctx,input,output)
  const [dry]=input.edges
  return {rack,dry,input,oscillators,delays,convolvers}
}

test('Echo urmărește BPM, Delay păstrează timpul în milisecunde',()=>{
  assert.equal(parameter('Echo',3,120).value,.5)
  assert.equal(parameter('Echo',1,100).value,.3)
  assert.equal(parameter('Echo',5).value,1)
  assert.equal(parameter('Delay',375,150).value,.375)
})

test('bypass și MIX zero nu pornesc procesarea',()=>{
  const {rack,dry,input,convolvers}=setup()
  rack.apply('Reverb',false,80,4400)
  rack.apply('Reverb',true,0,4400)
  assert.equal(input.edges.size,1)
  assert.equal(dry.gain.value,1)
  assert.equal(convolvers.length,0)
})

test('Echo are feedback amortizat, Delay are o singură repetare',()=>{
  const {rack,delays}=setup()
  rack.apply('Echo',true,30,.5)
  const [damping,wet]=delays[0].edges
  const [feedback]=damping.edges
  assert.ok(feedback.gain.value>0 && feedback.gain.value<1)
  assert.ok(feedback.edges.has(delays[0]))
  assert.equal(wet.gain.value,.3)
  rack.apply('Delay',true,45,.4)
  assert.equal(delays[1].edges.size,1)
  assert.equal(delays[1].delayTime.value,.4)
  rack.clear()
  assert.equal(feedback.edges.size,0)
})

test('modificarea vitezei păstrează oscilatorul, oprirea îl eliberează',async()=>{
  const {rack,oscillators,dry,input}=setup()
  rack.apply('Flanger',true,40,.25)
  rack.apply('Flanger',true,50,.8)
  assert.equal(oscillators.length,1)
  assert.equal(oscillators[0].frequency.value,.8)
  assert.equal(dry.gain.value,.5)
  rack.apply('Flanger',false,50,.8)
  assert.equal(dry.gain.value,1)
  await new Promise(resolve=>setTimeout(resolve,100))
  assert.equal(oscillators[0].running,false)
  assert.equal(input.edges.size,1)
})

test('Reverb stereo are o coadă descrescătoare și ton reglabil',()=>{
  const {rack,convolvers}=setup()
  rack.apply('Reverb',true,20,1800)
  rack.apply('Reverb',true,35,3200)
  assert.equal(convolvers.length,1)
  const [tone]=convolvers[0].edges
  assert.equal(tone.frequency.value,3200)
  for(const side of [0,1]){
    const data=convolvers[0].buffer.getChannelData(side)
    assert.equal(data.length,105600)
    assert.ok(data.slice(-100).every(value=>Math.abs(value)<1e-8))
  }
  rack.clear()
})

test('schimbarea piesei curăță doar canalul ales, inclusiv efectele în curs de oprire',()=>{
  const a=setup(), b=setup()
  a.rack.apply('Flanger',true,50,.4)
  a.rack.apply('Delay',true,40,.6)
  b.rack.apply('Echo',true,25,.5)
  a.rack.clear()
  assert.equal(a.input.edges.size,1)
  assert.equal(a.dry.gain.value,1)
  assert.equal(a.oscillators[0].running,false)
  assert.equal(b.input.edges.size,2)
  assert.equal(b.dry.gain.value,.75)
  b.rack.clear()
})

test('efecte simultane cu mix normalizat și bypass independent',()=>{
  const {rack,delays,dry,input,oscillators,convolvers}=setup()
  rack.apply('Echo',true,60,.5)
  rack.apply('Delay',true,60,.2)
  const [,echo] = delays[0].edges
  const [delay] = delays[1].edges
  assert.equal(dry.gain.value,0)
  assert.equal(echo.gain.value,.5)
  assert.equal(delay.gain.value,.5)
  rack.apply('Reverb',true,25,2400)
  rack.apply('Flanger',true,40,.3)
  assert.equal(input.edges.size,5)
  assert.equal(convolvers.length,1)
  rack.apply('Flanger',false,40,.3)
  rack.apply('Reverb',false,25,2400)
  rack.apply('Delay',false,60,.2)
  assert.equal(delay.gain.value,0)
  assert.equal(echo.gain.value,.6)
  assert.equal(dry.gain.value,.4)
  rack.clear()
  assert.equal(oscillators[0].running,false)
  assert.equal(input.edges.size,1)
})
