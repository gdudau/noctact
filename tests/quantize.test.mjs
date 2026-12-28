import { test } from 'node:test'
import assert from 'node:assert/strict'
import { inPhase, onBeat, wholeLoop } from '../packages/audio/quantize.mjs'
import { createLanding } from '../packages/ui/landing.ts'

const beat = {bpm:120,offset:.3}
const near = (value,expected)=>assert.ok(Math.abs(value-expected)<1e-9,value+' ≠ '+expected)

test('reperul se așază pe cea mai apropiată bătaie din piesă',()=>{
  near(onBeat(10.4,beat,60),10.3)
  near(onBeat(10.6,beat,60),10.8)
  near(onBeat(0,beat,60),.3)
  near(onBeat(59.95,beat,60),59.8)
  assert.equal(onBeat(10.4,undefined,60),10.4)
  assert.equal(onBeat(10.4,{bpm:0,offset:0},60),10.4)
})

test('saltul păstrează locul din bătaie și rămâne la cel mult o jumătate de bătaie de reper',()=>{
  for (const now of [20.3,20.35,20.52,20.79]) {
    const place = inPhase(10.3,now,beat,60)
    const beats = (now-place)/.5
    near(beats,Math.round(beats))
    assert.ok(Math.abs(place-10.3)<=.25+1e-9)
  }
  assert.ok(inPhase(0,20.52,beat,60)>=0)
  assert.equal(inPhase(10,20,undefined,60),10)
})

test('IN și OUT dau o buclă de bătăi întregi',()=>{
  const loop = wholeLoop(10.4,12.2,beat,60)
  near(loop.start,10.3)
  near(loop.end,12.3)
  assert.equal(loop.beats,4)
  assert.equal(wholeLoop(10.3,10.45,beat,60).beats,1)
  assert.equal(wholeLoop(10.3,10.35,beat,60),undefined)
  assert.equal(wholeLoop(12,10,beat,60),undefined)
  assert.equal(wholeLoop(10,12,undefined,60),undefined)
})

test('SYNC are întâietate, iar fără cuantizare saltul este exact',()=>{
  const setup = (quantize,fit=time=>time,paused=false)=>{
    const media = {paused,currentTime:20.5,duration:60}, leaps = []
    createLanding(media,{fit,leap:time=>leaps.push(time)},beat,quantize).land(10.3)
    return [media.currentTime,leaps.length]
  }
  assert.deepEqual(setup(false),[10.3,0])
  assert.deepEqual(setup(true),[20.5,1])
  assert.deepEqual(setup(true,()=>10.4),[10.4,0])
  assert.deepEqual(setup(true,()=>10.4,true),[10.3,0])
})
