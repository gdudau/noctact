import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createEngine } from '../packages/audio/engine.ts'

class NodeStub {
  constructor(ctx, options) {
    this.frequency = {value:options?.frequency,setTargetAtTime(v){this.value=v}}
    this.gain = { value: options?.gain ?? 1, cancelScheduledValues(){}, setTargetAtTime(v) {this.value = v} }
  }
  connect(node) { this.next = node; return node }
}

function setup() {
  globalThis.GainNode = globalThis.DynamicsCompressorNode = globalThis.AnalyserNode = globalThis.DelayNode = globalThis.BiquadFilterNode = NodeStub
  globalThis.AudioContext = class {
    sampleRate = 48000
    createGain() {return new NodeStub()}
    createMediaElementSource() {return new NodeStub()}
    state = 'running'
    async resume() {this.state = 'running'}
    async setSinkId(id) {this.sink = id}
    addEventListener() {}
  }
  globalThis.Audio = class {
    get paused() {return !this.playing}
    play() {this.playing = true}
    pause() {this.playing = false}
    removeAttribute() {this.src = ''}
    load() {}
    addEventListener() {}
  }
}

test('două canale independente și eliberarea sursei la schimbarea piesei', async t=>{
  setup()
  const revoke = t.mock.method(URL,'revokeObjectURL',()=>{})
  const engine = createEngine()
  const [a,b] = engine.channels
  a.media.src = 'blob:trackA'
  b.media.src = 'blob:trackB'
  await engine.play(0)
  await engine.play(1)
  engine.crossfade(-1)
  assert.equal(a.fade.gain.value,1)
  assert.equal(b.fade.gain.value,0)
  engine.trim(0,-6)
  assert.ok(Math.abs(a.trim.gain.value-.501)<.001)
  assert.equal(b.trim.gain.value,1)
  assert.equal(a.trim.next,a.eq.low)
  engine.adjust(a.eq.low.gain,5)
  assert.notEqual(a.eq.low.gain.value,b.eq.low.gain.value)
  a.sweep(-100)
  assert.equal(a.eq.high.next.frequency.value,80)
  assert.equal(b.eq.high.next.frequency.value,24000)
  a.sweep(100)
  assert.equal(a.eq.high.next.next.frequency.value,12000)
  a.sweep(0)
  assert.equal(a.eq.high.next.next.frequency.value,0)
  engine.release(0)
  assert.equal(a.media.playing,false)
  assert.equal(b.media.playing,true)
  assert.equal(b.media.src,'blob:trackB')
  assert.deepEqual(revoke.mock.calls[0].arguments,['blob:trackA'])
})

test('cinci benzi EQ independente în ordinea frecvențelor',()=>{
  setup()
  const [a,b]=createEngine().channels
  const bands = Object.values(a.eq)
  assert.deepEqual(bands.map(n=>n.frequency.value),[100,320,1000,3200,10000])
  for (let i=0;i<4;i++) assert.equal(bands[i].next,bands[i+1])
  assert.notEqual(a.eq.lower,b.eq.lower)
})

test('mixul repornește pe noua ieșire numai dacă o piesă este în redare',async()=>{
  setup()
  let ctx
  const Base = globalThis.AudioContext
  globalThis.AudioContext = class extends Base {constructor() {super(); ctx = this}}
  const engine = createEngine()
  ctx.state = 'suspended'
  await engine.route('')
  assert.equal(ctx.state,'suspended')
  engine.channels[0].media.play()
  await engine.route('boxe')
  assert.deepEqual([ctx.sink,ctx.state],['boxe','running'])
})
