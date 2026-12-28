import { test } from 'node:test'
import assert from 'node:assert/strict'
import { keepPlaying } from '../packages/audio/steady.ts'

class Media extends EventTarget {
  paused = true
  ended = false
  async play() {this.paused = false}
  // Like Chromium, the event arrives after the state has changed.
  halt() {this.paused = true; this.dispatchEvent(new Event('pause'))}
  pause() {if (!this.paused) this.halt()}
}
function setup() {
  let time = 10000
  const a = new Media, b = new Media, devices = new EventTarget
  devices.enumerateDevices = async()=>[]
  keepPlaying([a,b],devices,()=>time)
  a.play()
  b.play()
  return {a,b,wait:ms=>{time += ms},unplug:()=>devices.dispatchEvent(new Event('devicechange'))}
}

test('redarea continuă când dispare o ieșire audio, în orice ordine a evenimentelor',()=>{
  const first = setup()
  first.a.halt(); first.b.halt()
  assert.equal(first.a.paused,true)
  first.wait(160); first.unplug()
  assert.deepEqual([first.a.paused,first.b.paused],[false,false])
  const second = setup()
  second.unplug(); second.wait(50); second.a.halt()
  assert.equal(second.a.paused,false)
})

test('pauza cerută de utilizator sau de sistem rămâne',()=>{
  const {a,b,wait,unplug} = setup()
  a.pause()
  b.halt()
  wait(2000); unplug()
  assert.deepEqual([a.paused,b.paused],[true,true])
  wait(5000); a.play(); a.halt(); a.pause()
  unplug()
  assert.equal(a.paused,true)
  a.play(); a.ended = true; a.halt()
  assert.equal(a.paused,true)
})
