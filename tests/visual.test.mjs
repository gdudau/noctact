import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createTint } from '../packages/audio/bands.mjs'
import { clampTime, colours, rotationDelta, sampleTime, envelope } from '../packages/audio/visual.mjs'

test('rotirea peste discontinuitatea ±π păstrează direcția',()=>{
  const delta = rotationDelta(Math.PI-.1,-Math.PI+.1)
  assert.ok(Math.abs(delta-.2)<1e-10)
  assert.equal(clampTime(-1,30),0)
  assert.equal(clampTime(32,30),30)
})
test('centru comun și compensarea vitezei',()=>{
  assert.equal(sampleTime(50,.5,16,.84),50)
  assert.equal(sampleTime(100,.75,8,1.1),102.2)
})
test('anvelopa păstrează vârfurile pe ambele canale',()=>{
  const peaks = envelope({
    duration:1,numberOfChannels:2,
    getChannelData(i) {
      const data = new Float32Array(240)
      data[i?239:0] = i ? -.5 : 1
      return data
    }
  })
  assert.equal(peaks.length,120)
  assert.equal(peaks[0],128)
  assert.equal(peaks[119],64)
  assert.equal(peaks[60],0)
})
test('forma de undă urmează ceasul playerului, și când fișierul decodat este mai scurt',()=>{
  const data = new Float32Array(240)
  data[120] = 1
  const peaks = envelope({duration:1,numberOfChannels:1,getChannelData:()=>data},1.25)
  assert.equal(peaks.length,150)
  assert.equal(peaks.indexOf(128),60)
  assert.ok(colours(data,150,240,1.25).subarray(120*3).every(value=>!value))
})

test('culoarea formei de undă urmează banda principală',()=>{
  const rate = 12000, part = 1200
  const tones = [60,700,5000]
  const samples = Float32Array.from({length:4*part},(_,i)=>{
    const hz = tones[Math.floor(i/part)]
    return hz ? Math.sin(2*Math.PI*hz*i/rate) : 0
  })
  const bands = colours(samples,4,rate)
  for (let i=0;i<3;i++) assert.equal(bands.subarray(i*3,i*3+3).indexOf(255),i)
  assert.deepEqual([...bands.subarray(9)].map(value=>value<=255),[true,true,true])
  assert.deepEqual([...colours(new Float32Array(10),1,rate)],[0,0,0])
  const inks = ['#ff4848','#46e878','#4a9cff'], tint = createTint(inks)
  assert.equal(tint(255,0,0),'rgb(255 72 72)')
  assert.notEqual(tint(255,0,0),tint(0,0,255))
  // On paper a mixture stays between its colours instead of turning pale.
  assert.equal(createTint(['#c00000','#006000','#0000c0'],true)(255,255,255),'rgb(64 32 64)')
})
