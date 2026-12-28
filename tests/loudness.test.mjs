import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {autoGain,measure} from '../packages/audio/loudness.mjs'
import {level} from '../apps/desktop/analyze.cjs'
import {catalog} from '../apps/desktop/catalog.cjs'

const near=(a,b,limit)=>assert.ok(Math.abs(a-b)<=limit,a+' ≠ '+b)
function tone(rate,gain,seconds=6,hz=997) {
  return Float32Array.from({length:rate*seconds},(_,i)=>gain*Math.sin(2*Math.PI*hz*i/rate))
}

test('sinusul de referință BS.1770 măsoară −3 LUFS pe un canal',()=>{
  for (const rate of [12000,48000]) near(measure([tone(rate,1)],rate).loudness,-3.01,.1)
  const half=tone(48000,.5)
  near(measure([half,half],48000).loudness,-6.02,.1)
  near(measure([half],48000).peak,-6.02,.01)
  assert.equal(measure([new Float32Array(48000*3)],48000),undefined)
})

test('pauzele lungi nu scad intensitatea măsurată',()=>{
  const data=new Float32Array(48000*20)
  data.set(tone(48000,.5,5))
  near(measure([data],48000).loudness,-9.03,.3)
})

test('măsurarea din interfață corespunde cu FFmpeg',t=>{
  const source='aevalsrc=0.4*sin(2*PI*110*t)*(0.4+0.6*lt(mod(t\\,0.5)\\,0.1))+0.1*sin(2*PI*2500*t):s=48000:d=8'
  const run=args=>spawnSync('ffmpeg',['-hide_banner','-nostats','-f','lavfi','-i',source,...args],{maxBuffer:4e6})
  const raw=run(['-v','error','-f','f32le','-'])
  if (raw.error?.code==='ENOENT') return t.skip()
  const expected=level(run(['-af','ebur128=peak=sample:framelog=verbose','-f','null','-']).stderr.toString())
  const bytes=raw.stdout
  const data=new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length))
  const own=measure([data],48000)
  near(own.loudness,expected.loudness,.2)
  near(own.peak,expected.peak,.1)
})

test('gain-ul automat apropie piesele și respectă vârfurile',()=>{
  assert.equal(autoGain({loudness:-7,peak:0}),-5)
  assert.equal(autoGain({loudness:-18,peak:-8}),6)
  assert.equal(autoGain({loudness:-20,peak:0}),3)
  assert.equal(autoGain({loudness:-20,peak:4}),0)
  assert.equal(autoGain({loudness:-50,peak:-40}),12)
  assert.equal(autoGain(undefined),0)
})

test('rezumatul fără semnal nu produce o valoare',()=>{
  assert.equal(level('Summary:\n I: -70.0 LUFS\n Peak: -inf dBFS'),undefined)
  assert.equal(level(''),undefined)
})

test('intensitatea se salvează și se șterge când fișierul se schimbă',t=>{
  const folder=mkdtempSync(join(tmpdir(),'deckforge-level-'))
  t.after(()=>rmSync(folder,{recursive:true,force:true}))
  const db=catalog(join(folder,'test.sqlite'))
  t.after(()=>db.close())
  const path=join(folder,'a.flac')
  const [row]=db.insert([{path,size:1,modified:1}])
  db.level(row.id,{loudness:-9.5,peak:-.2})
  assert.equal(db.snapshot().tracks[0].loudness,-9.5)
  assert.equal(db.insert([{path,size:2,modified:2}])[0].loudness,null)
})
