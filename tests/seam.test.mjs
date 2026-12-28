import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createSeam } from '../packages/audio/seam.ts'

const loading = Promise.resolve()
// A track that plays with an invented clock. The orders are what the audio thread would receive.
async function deck(t,{module=true}={}) {
  t.mock.timers.enable({apis:['setInterval']})
  let clock = 0
  const orders = []
  globalThis.AudioWorkletNode = class {
    port = {postMessage:part=>orders.push(part && {...part,at:clock*48000})}
    connect(node) {return node}
  }
  const ctx = {sampleRate:48000,get currentTime() {return clock},createGain:()=>({})}
  const media = new class extends EventTarget {
    paused = true
    ended = false
    seeking = false
    duration = 60
    defaultPlaybackRate = 1
    #time = 0
    #rate = 1
    seeks = 0
    get currentTime() {return this.#time}
    set currentTime(time) {
      this.#time = time
      this.seeks++
      this.dispatchEvent(new Event('seeking'))
    }
    get playbackRate() {return this.#rate}
    set playbackRate(rate) {
      this.#rate = rate
      this.dispatchEvent(new Event('ratechange'))
    }
    async play() {
      this.paused = false
      this.dispatchEvent(new Event('play'))
    }
    pause() {
      this.paused = true
      this.dispatchEvent(new Event('pause'))
    }
    advance(seconds) {if (!this.paused) this.#time += seconds*this.#rate}
  }()
  const source = {connect:node=>node,disconnect() {}}
  const seam = createSeam(ctx,media,source,module ? loading : undefined,()=>clock*1000)
  await loading
  await null
  function run(seconds) {
    for (let i=0;i<Math.round(seconds*100);i++) {
      clock += .01
      media.advance(.01)
      t.mock.timers.tick(10)
    }
  }
  return {media,seam,orders,run}
}
const near = (a,b,room=.02)=>assert.ok(Math.abs(a-b)<room,a+' / '+b)

test('memoria preia bucla înainte de capăt, iar piesa o urmează în tăcere',async t=>{
  const {media,seam,orders,run} = await deck(t)
  await media.play()
  run(1.5)
  let back = 0, exits = 0
  const stop = seam.watch({start:1,end:2},()=>exits++,length=>{back += length})
  run(.4)
  assert.equal(orders.length,0)
  run(.09)
  assert.equal(orders.length,1)
  near(orders[0].length,48000,1)
  near(orders[0].tail,96000,2)
  assert.ok(orders[0].at<orders[0].tail)
  assert.equal(media.seeks,0)
  run(3.26)
  // Four whole turns, counted exactly, although the track itself was moved by hand.
  near(back,4,1e-9)
  near(seam.heard.currentTime,1.25)
  near(media.currentTime,seam.heard.currentTime)
  assert.equal(orders.length,1)
  stop()
  run(.3)
  assert.equal(orders.at(-1),null)
  assert.equal(exits,0)
  run(1)
  near(media.currentTime,2.55)
})

test('un salt, un alt tempo sau pauza opresc imediat repetarea din memorie',async t=>{
  for (const act of [m=>{m.currentTime = 1.4},m=>{m.playbackRate = 1.05},m=>m.pause(),m=>{m.currentTime = 9}]) {
    const {media,seam,orders,run} = await deck(t)
    await media.play()
    run(1.5)
    let exits = 0
    seam.watch({start:1,end:2},()=>exits++,()=>{})
    run(1)
    assert.equal(orders.length,1)
    act(media)
    assert.equal(orders.at(-1),null)
    assert.equal(exits,media.currentTime===9 ? 1 : 0)
    t.mock.timers.reset()
  }
})

test('fără trecut în memorie piesa sare o dată, puțin mai devreme, apoi bucla se reține',async t=>{
  const {media,seam,orders,run} = await deck(t)
  await media.play()
  media.currentTime = 5.3
  seam.watch({start:5,end:6},assert.fail,()=>{})
  run(.65)
  assert.equal(orders.length,0)
  near(media.currentTime,4.95)
  run(1)
  assert.equal(orders.length,1)
})

test('OUT după capăt și bucla scurtată continuă din memorie',async t=>{
  const {media,seam,orders,run} = await deck(t)
  await media.play()
  run(2.03)
  assert.equal(seam.take({start:1,end:2}),true)
  let back = 0
  const wrapped = length=>{back += length}
  const stop = seam.watch({start:1,end:2},assert.fail,wrapped)
  run(.6)
  assert.equal(back,1)
  // Between the two watches nothing is lost, and the rhythm goes on.
  assert.equal(seam.take({start:1,end:1.5}),true)
  stop()
  seam.watch({start:1,end:1.5},assert.fail,wrapped)
  run(.01)
  assert.equal(back,1.5)
  near(seam.heard.currentTime,1.14)
  assert.equal(orders.at(-1).length,24000)
  assert.equal(seam.take({start:1,end:4}),false)
})

test('fără modul bucla mută piesa înapoi, ca înainte',async t=>{
  const {media,seam,orders,run} = await deck(t,{module:false})
  await media.play()
  run(1.5)
  assert.equal(seam.take({start:1,end:1.4}),false)
  seam.watch({start:1,end:2},assert.fail,()=>{})
  run(.6)
  near(media.currentTime,1.1)
  assert.equal(orders.length,0)
})
