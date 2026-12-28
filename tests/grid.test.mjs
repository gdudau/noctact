import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {catalog} from '../apps/desktop/catalog.cjs'
import {fitNear} from '../packages/audio/beat.mjs'
import {anchorGrid,beatTimes,paceGrid,shiftGrid} from '../packages/audio/gridEdit.mjs'
import {tapGrid,tapTempo} from '../packages/audio/tap.mjs'

const close=(a,b,limit=1e-6)=>assert.ok(Math.abs(a-b)<=limit,a+' ≠ '+b)
function phase(beat,time) {
  const turn=(time-beat.offset)*beat.bpm/60
  return Math.abs(turn-Math.round(turn))*60/beat.bpm
}
function peaks(bpm,offset,seconds=240) {
  const data=new Uint8Array(seconds*120).fill(4)
  for (let n=0,time=offset;time<seconds;n++,time=offset+n*60/bpm) {
    for (let i=0;i<6;i++) data[Math.floor(time*120)+i]=Math.max(4,100-16*i)
  }
  return data
}
// Repeatable hand jitter of up to 25 ms.
const hand=(bpm,from,count,late=0)=>Array.from({length:count},(_,n)=>
  from+n*60/bpm+late+.025*Math.sin(n*7.3))

test('mutarea și ancorarea păstrează poziția în interiorul unei bătăi',()=>{
  const beat={bpm:120,offset:.1}
  close(shiftGrid(beat,-.2).offset,.4)
  close(shiftGrid(beat,1.05).offset,.15)
  close(phase(anchorGrid(beat,61.23),61.23),0)
})

test('schimbarea BPM-ului păstrează bătaia de lângă poziția de redare',()=>{
  const beat={bpm:120,offset:.1}
  const next=paceGrid(beat,124,100.2)
  assert.equal(next.bpm,124)
  close(phase(next,100.1),0)
  assert.equal(paceGrid(beat,0,10),undefined)
  assert.equal(paceGrid(beat,NaN,10),undefined)
  close(phase(paceGrid(undefined,128,33),33),0)
})

test('liniile afișate acoperă intervalul fără poziții negative',()=>{
  assert.deepEqual(beatTimes({bpm:60,offset:.5},-4,3).map(t=>+t.toFixed(3)),[.5,1.5,2.5])
  assert.equal(beatTimes({bpm:120,offset:0},10,12).length,5)
})

test('TAP cere patru bătăi și acceptă una omisă',()=>{
  assert.equal(tapTempo([0,.5,1]),undefined)
  close(tapTempo([0,.5,1,1.5]).bpm,120)
  close(tapTempo([10,10.5,11.5,12,12.5]).bpm,120)
  assert.equal(tapTempo([1,1,1,1]),undefined)
})

test('TAP imprecis găsește grila exactă din forma de undă',()=>{
  for (const bpm of [87.3,124,126.4,174]) {
    const data=peaks(bpm,.21)
    const first=.21+80*60/bpm
    const beat=tapGrid(hand(bpm,first,12,.03),tempo=>fitNear(data,240,tempo))
    close(beat.bpm,bpm,.02)
    for (const n of [0,200]) assert.ok(phase(beat,.21+n*60/bpm)<.012,bpm+' la bătaia '+n)
  }
})

test('TAP pe contratimp mută grila, iar fără ritm rămâne tempo-ul bătut',()=>{
  const data=peaks(120,.2)
  const off=tapGrid(hand(120,40.45,12),tempo=>fitNear(data,240,tempo))
  close(off.bpm,120,.02)
  assert.ok(phase(off,40.45)<.03)
  const plain=tapGrid(hand(100,20,12),tempo=>fitNear(new Uint8Array(240*120),240,tempo))
  close(plain.bpm,100,1.5)
})

test('grila corectată se salvează și Automat revine la măsurare',t=>{
  const folder=mkdtempSync(join(tmpdir(),'deckforge-grid-'))
  t.after(()=>rmSync(folder,{recursive:true,force:true}))
  const file=join(folder,'test.sqlite')
  const db=catalog(file)
  const [row]=db.insert([{path:join(folder,'a.flac'),size:1,modified:1}])
  db.tempo(row.id,128)
  assert.equal(db.grid(row.id,130,.25).userOffset,.25)
  assert.throws(()=>db.grid(row.id,130,2),/Grilă/)
  assert.throws(()=>db.grid(row.id,null,.1),/Grilă/)
  db.close()
  const again=catalog(file)
  const [saved]=again.snapshot().tracks
  assert.deepEqual([saved.bpm,saved.userOffset],[130,.25])
  const reset=again.grid(row.id,null,null)
  assert.deepEqual([reset.bpm,reset.userBpm,reset.userOffset],[128,null,null])
  again.close()
})

test('începutul măsurii se salvează cu grila și dispare la revenirea pe Automat',t=>{
  const folder=mkdtempSync(join(tmpdir(),'deckforge-bar-'))
  t.after(()=>rmSync(folder,{recursive:true,force:true}))
  const db=catalog(join(folder,'test.sqlite'))
  const [row]=db.insert([{path:join(folder,'a.flac'),size:1,modified:1}])
  assert.equal(db.grid(row.id,120,.25,1.25).userBar,1.25)
  assert.throws(()=>db.grid(row.id,120,.25,2.5),/Grilă/)
  assert.throws(()=>db.grid(row.id,120,null,1),/Grilă/)
  assert.equal(db.grid(row.id,null,null,null).userBar,null)
  db.close()
})
