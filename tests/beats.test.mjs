import { test } from 'node:test'
import assert from 'node:assert/strict'
import { detectBeat,alignment,retune } from '../packages/audio/beat.mjs'
test('tempo estimat pe impulsuri cu poziție inițială cunoscută',()=>{
  for (const bpm of [90,120,128,150]) {
    const peaks = new Uint8Array(120*30)
    for (let i=12;i<peaks.length;i+=7200/bpm) peaks[Math.round(i)]=100
    const rhythm = detectBeat(peaks,30)
    assert.ok(Math.abs(rhythm.bpm-bpm)<.5)
    assert.ok(Math.abs(rhythm.offset-.1)<.01)
  }
  assert.equal(detectBeat(new Uint8Array(2000),20),undefined)
})
test('SYNC corectează viteza și faza în limita cursei',()=>{
  const target = {bpm:120,offset:0}
  const master = {bpm:126,offset:.2}
  const result = alignment(target,master,1.1,.2,1)
  assert.equal(result.rate,1.05)
  assert.equal(result.time,1)
  assert.equal(alignment(target,{bpm:160,offset:0},0,0,1),undefined)
})

function envelope(bpm,{seconds=300,offset=.2,from=0,weak=1}={}) {
  const peaks = new Uint8Array(seconds*120)
  for (let beat=0,time=offset;time<seconds;beat++,time=offset+beat*60/bpm) {
    if (time<from) continue
    const start = Math.floor(time*120)
    for (let i=start;i<Math.min(peaks.length,start+20);i++) {
      peaks[i] = 110*(beat%2?weak:1)*Math.exp(-.2*(i-start))
    }
  }
  return peaks
}
function drift(beat,bpm,offset,time) {
  const real = offset+Math.round((time-offset)*bpm/60)*60/bpm
  const phase = (real-beat.offset)*beat.bpm/60
  return Math.abs(phase-Math.round(phase))*60/beat.bpm
}

test('grila rămâne pe beat până la final, inclusiv cu intro fără ritm',()=>{
  for (const bpm of [70,122.5,124,125.3,126.4,133.7,174]) for (const from of [0,60]) {
    const beat = detectBeat(envelope(bpm,{from}),300)
    assert.ok(Math.abs(beat.bpm-bpm)<.01,bpm+' → '+beat.bpm)
    for (const time of [100,200,295]) assert.ok(drift(beat,bpm,.2,time)<.01,bpm+' la '+time)
  }
})

test('÷2 și ×2 aleg citirea fără a pierde fazele',()=>{
  const beat = {bpm:174,offset:.3}
  const half = retune(beat,87.02)
  assert.equal(half.bpm,87)
  assert.equal(half.offset,.3)
  assert.equal(retune(half,174).bpm,174)
  assert.ok(Math.abs(retune({bpm:87,offset:.6},174).offset-(.6-60/174))<1e-9)
  assert.equal(retune(beat,undefined),beat)
  assert.equal(retune(undefined,120),undefined)
})

test('SYNC potrivește 87 cu 174 BPM în ambele sensuri',()=>{
  const slow = {bpm:87,offset:.1}, fast = {bpm:174,offset:.25}
  for (const [target,source] of [[slow,fast],[fast,slow]]) {
    const {rate,time} = alignment(target,source,40.2,61.7,1)
    assert.equal(rate,1)
    const quick = 60/174
    const gap = ((time-target.offset)-(61.7-source.offset))/quick
    assert.ok(Math.abs(gap-Math.round(gap))<1e-6)
    assert.ok(Math.abs(time-40.2)<=quick/2+1e-9)
  }
  assert.equal(alignment({bpm:100,offset:0},{bpm:140,offset:0},0,0,1),undefined)
})

test('eticheta corectă alege octava, iar una greșită este ignorată',()=>{
  const beat = {bpm:87,offset:.1}
  assert.equal(retune(beat,174).bpm,174)
  assert.equal(retune(beat,173).bpm,174)
  assert.equal(retune({bpm:128,offset:0},100).bpm,128)
  assert.equal(retune({bpm:142,offset:0},100).bpm,142)
})

// Hits are given in beats: the moment inside the pattern, the strength and whether it is a bass sound.
function pattern(bpm,length,hits,{seconds=200,offset=.2}={}) {
  const peaks = new Uint8Array(seconds*120), bands = new Uint8Array(peaks.length*3)
  for (let round=0;offset+round*length*60/bpm<seconds;round++) for (const [at,power,low] of hits) {
    const start = Math.round((offset+(round*length+at)*60/bpm)*120)
    for (let i=start;i<Math.min(peaks.length,start+14);i++) {
      const level = power*Math.exp(-.25*(i-start))
      if (level<=peaks[i]) continue
      peaks[i] = level
      bands.set(low ? [255,90,20] : [60,255,120],i*3)
    }
  }
  return {peaks,bands,seconds}
}

test('accentele din trei în trei nu ascund tempoul real',()=>{
  // Every half beat is heard, and every third one is louder until the pattern starts again after eight beats.
  const hits = Array.from({length:16},(_,i)=>[i/2,i%3 ? 45 : 110,i%3===0])
  for (const bpm of [120,126,132,138,144,150,156]) {
    const {peaks,bands,seconds} = pattern(bpm,8,hits)
    const beat = detectBeat(peaks,seconds,bands)
    assert.ok(Math.abs(beat.bpm-bpm)<.05,bpm+' → '+beat.bpm)
  }
})

test('grila cade pe kick, nu pe sunetul mai tare dintre bătăi',()=>{
  const {peaks,bands,seconds} = pattern(126,1,[[0,60,true],[.5,115,false]])
  const half = 30/126
  assert.ok(drift(detectBeat(peaks,seconds),126,.2+half,100)<.01)
  const beat = detectBeat(peaks,seconds,bands)
  assert.ok(Math.abs(beat.bpm-126)<.01)
  assert.ok(beat.offset>=0 && beat.offset<60/beat.bpm)
  for (const time of [5,100,195]) assert.ok(drift(beat,126,.2,time)<.01)
})

test('un ritm cu kick și între bătăi își păstrează grila',()=>{
  const {peaks,bands,seconds} = pattern(120,2,[[0,115,true],[.5,40,false],[1,110,false],[1.5,100,true]])
  const beat = detectBeat(peaks,seconds,bands)
  assert.ok(Math.abs(beat.bpm-120)<.01,'BPM '+beat.bpm)
  assert.ok(drift(beat,120,.2,100)<.01)
})

test('sunetele fără ritm nu primesc un BPM inventat',()=>{
  const next = random(5), count = 120*200
  const noise = Uint8Array.from({length:count},()=>60+50*next())
  const pad = Uint8Array.from({length:count},(_,i)=>50+30*Math.sin(i/700)+12*next())
  assert.equal(detectBeat(noise,200),undefined)
  assert.equal(detectBeat(pad,200),undefined)
})
function random(seed) {
  return ()=>(seed = seed*16807%2147483647)/2147483647
}
