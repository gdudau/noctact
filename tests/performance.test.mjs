import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createMarkers } from '../packages/sources/markers.mjs'
import { beatLoop, manualLoop, wrapTime, watchLoop } from '../packages/audio/loops.mjs'
import { cutoffs } from '../packages/audio/filter.mjs'

test('Hot Cue la zero, opt poziții independente și ștergere per piesă',()=>{
  const markers = createMarkers()
  let changes = 0
  const stop = markers.subscribe(()=>changes++)
  for (let i=0;i<8;i++) markers.edit('A',i,i*10,false)
  assert.equal(markers.edit('A',0,17,false),0)
  assert.equal(markers.edit('A',7,17,false),70)
  markers.edit('A',0,0,true)
  stop()
  markers.edit('B',0,3,false)
  assert.equal(changes,9)
  assert.equal(markers.read('A')[0],undefined)
  assert.equal(markers.read('A')[7],70)
  assert.equal(markers.read('B')[0],3)
})

test('bucle pe grilă, redimensionare și capăt de piesă',()=>{
  const beat = {bpm:120,offset:.125}
  const range = beatLoop(3.2,60,beat,4)
  assert.deepEqual(range,{start:3.125,end:5.125,beats:4})
  assert.equal(beatLoop(range.start,60,beat,2).end,4.125)
  assert.equal(beatLoop(59.99,60,beat,16).end,59.625)
  assert.equal(beatLoop(0,1,beat,4),undefined)
  assert.equal(beatLoop(0,10,undefined,4),undefined)
})

test('IN/OUT validează limitele și păstrează timpul rămas la repetare',()=>{
  assert.equal(manualLoop(1,1.05,10),undefined)
  assert.equal(manualLoop(1,11,10),undefined)
  assert.equal(manualLoop(undefined,1,10),undefined)
  const range = manualLoop(1,2,10)
  assert.equal(wrapTime(1.25,range),1.25)
  assert.equal(wrapTime(2,range),1)
  assert.equal(wrapTime(4.125,range),1.125)
})

test('bucla urmărește redarea și curăță evenimentele la ieșire',t=>{
  let tick
  t.mock.method(globalThis,'setInterval',fn=>{tick=fn})
  const media = new EventTarget()
  media.currentTime = 3.125
  let exits = 0
  let back = 0
  const cleanup = watchLoop(media,{start:1,end:3},()=>exits++,amount=>{back += amount})
  tick()
  assert.equal(media.currentTime,1.125)
  // What slip needs in order to return to the place the track would have reached.
  assert.equal(back,2)
  media.dispatchEvent(new Event('seeking'))
  assert.equal(exits,0)
  media.paused = true
  media.currentTime = 5
  tick()
  assert.equal(media.currentTime,5)
  media.dispatchEvent(new Event('seeking'))
  assert.equal(exits,1)
  cleanup()
  media.dispatchEvent(new Event('seeking'))
  assert.equal(exits,1)
})

test('filtru neutru, trece-jos și trece-sus',()=>{
  assert.deepEqual(cutoffs(0,44100),{low:22050,high:0})
  assert.deepEqual(cutoffs(-100,48000),{low:80,high:0})
  assert.deepEqual(cutoffs(100,48000),{low:24000,high:12000})
  assert.ok(cutoffs(-25,48000).low>cutoffs(-50,48000).low)
})
