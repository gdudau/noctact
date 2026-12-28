import { test } from 'node:test'
import assert from 'node:assert/strict'
import { scratchGrain } from '../packages/audio/scratch.mjs'
import { createPlatterSound } from '../packages/audio/platterSound.ts'

test('scratch redă eșantioane în ambele direcții, cu liniște în afara piesei',()=>{
  let buffer
  const gain = {setValueAtTime(){},linearRampToValueAtTime(){}}
  const ctx = {
    currentTime:10,
    createBuffer(_,n) {
      buffer = new Float32Array(n)
      return {getChannelData:()=>buffer}
    },
    createBufferSource:()=>({playbackRate:{},connect:node=>node,start(){}}),
    createGain:()=>({gain,connect(){}})
  }
  const input = {from:5,rate:16000,data:Float32Array.of(1,2,3)}
  const play = speed=>scratchGrain(ctx,{},input,5+1/16000,speed)
  assert.equal(play(0),undefined)
  assert.equal(play(-2).playbackRate.value,2)
  assert.deepEqual([...buffer.slice(0,3)],[2,1,0])
  play(1)
  assert.deepEqual([...buffer.slice(0,3)],[2,3,0])
})

test('sunetul de sub mână se citește pe bucăți, înainte să se termine cel vechi',async()=>{
  let clock = 0
  const asked = []
  const sound = createPlatterSound(async from=>{
    asked.push(from)
    // The end of the track is not decoded yet.
    return {from,rate:10,data:new Int16Array(from>=50 ? 0 : 120)}
  },()=>clock)
  const settle = ()=>new Promise(done=>setImmediate(done))
  assert.equal(sound.near(3,60),undefined)
  sound.near(3,60)
  await settle()
  assert.equal(sound.near(3,60).from,0)
  assert.deepEqual(asked,[0])
  clock = 100
  sound.near(10.5,60)
  await settle()
  assert.equal(sound.near(10.5,60).from,4.5)
  clock = 200
  sound.near(58,60)
  sound.near(58,60)
  await settle()
  assert.equal(sound.near(58,60).from,4.5)
  assert.deepEqual(asked,[0,4.5,52])
})
