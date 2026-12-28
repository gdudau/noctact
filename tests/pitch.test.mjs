import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createPitch, farthest, middle, nearest } from '../packages/audio/pitch.worklet.js'

const rate = 48000
function play(speed,make,seconds=4) {
  const pitch = createPitch(rate), out = new Float32Array(rate*seconds)
  const delays = []
  for (let at=0;at<out.length;at+=128) {
    const block = Float32Array.from({length:128},(_,i)=>make((at+i)/rate))
    pitch.process([block,block],[out.subarray(at,at+128),new Float32Array(128)],speed)
    delays.push(pitch.delay)
  }
  return {out,delays}
}
// The level of one note, and how much it wavers.
function note(out,hz) {
  const step = 4800, levels = []
  for (let from=rate;from+step<=out.length;from+=step) {
    let re = 0, im = 0
    for (let i=0;i<step;i++) {
      const w = (1-Math.cos(2*Math.PI*i/step))/step, a = 2*Math.PI*hz*(from+i)/rate
      re += out[from+i]*w*Math.cos(a)
      im += out[from+i]*w*Math.sin(a)
    }
    levels.push(Math.hypot(re,im)*2)
  }
  return {low:Math.min(...levels),high:Math.max(...levels)}
}

test('tonalitatea revine la loc, iar notele ținute nu oscilează',()=>{
  // The track plays faster or slower, so its notes arrive higher or lower than they were.
  for (const tempo of [.84,.94,1.02,1.05,1.16]) {
    const {out,delays} = play(1/tempo,t=>.2*Math.sin(2*Math.PI*220*tempo*t)+.2*Math.sin(2*Math.PI*330*tempo*t))
    for (const hz of [220,330]) {
      const {low,high} = note(out,hz)
      assert.ok(low>.19 && high<.205,`${tempo} ${hz}: ${low} ${high}`)
    }
    assert.ok(delays.every(delay=>delay>nearest-.002 && delay<farthest+.002),String(tempo))
  }
})

test('la viteza naturală sunetul trece neschimbat, cu aceeași întârziere',()=>{
  const make = t=>Math.sin(2*Math.PI*441*t)*.5
  const {out} = play(1,make,1), late = Math.round(middle*rate)-1
  for (let i=late+1;i<out.length;i+=37) assert.ok(Math.abs(out[i]-make((i-late)/rate))<1e-6)
})

test('după oprire și după revenirea la viteza naturală, întârzierea este din nou cea comună',()=>{
  const pitch = createPitch(rate), out = [new Float32Array(128),new Float32Array(128)]
  let t = 0
  const run = (seconds,speed,level=.3)=>{
    for (let n=0;n<seconds*rate/128;n++) {
      const block = Float32Array.from({length:128},()=>level*Math.sin(2*Math.PI*200*t++/rate))
      pitch.process([block],out,speed)
    }
  }
  run(.35,1/1.05)
  assert.ok(Math.abs(pitch.delay-middle)>.0005)
  run(.2,1)
  assert.ok(Math.abs(pitch.delay-middle)<.0001)
  run(.33,1.1)
  run(.3,1.1,0)
  assert.equal(pitch.delay,Math.round(middle*rate)/rate)
  pitch.process([],out,1)
  assert.ok(out[0].every(sample=>sample===0))
})
