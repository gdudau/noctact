import test from 'node:test'
import assert from 'node:assert/strict'
import { advise } from '../packages/advisor/transition.ts'
import { song, stage } from './helpers/stage.mjs'

// At 120 BPM a beat takes half a second and a bar two.
const beat = {bpm:120,offset:0,bar:0}
const parts = (...list)=>list.map(([kind,start,end])=>({kind,start,end}))
const from = more=>({beat,rate:1,duration:240,end:240,time:100,parts:parts(['full',0,208],['outro',208,240]),...more})
const to = more=>({beat,duration:240,start:0,time:0,parts:parts(['intro',0,16],['full',16,240]),...more})

test('tranziția începe cu ieșirea și se termină când piesa nouă intră complet',()=>{
  const {start,entry,beats,reason,lands} = advise(from(),to(),16)
  assert.deepEqual({start,entry,beats,reason,lands},{start:208,entry:0,beats:32,reason:'outro',lands:true})
  // A longer intro is entered later, on a bar, so the full part still comes at the end.
  const long = advise(from(),to({parts:parts(['intro',0,48],['full',48,240])}),16)
  assert.deepEqual([long.beats,long.entry,long.lands],[64,16,true])
})

test('dintr-un început lung fără bas nu se sare mai mult de opt măsuri',()=>{
  const slow = to({parts:parts(['intro',0,80],['full',80,240])})
  const {entry,beats,lands} = advise(from(),slow,16)
  assert.deepEqual([entry,beats,lands],[0,16,false])
  // The outro has room for 16 beats only, so 48 would be lost.
  const short = advise(from({parts:parts(['full',0,232],['outro',232,240])}),to({parts:parts(['intro',0,32],['full',32,240])}),16)
  assert.deepEqual([short.entry,short.beats,short.lands],[0,16,false])
})

test('fără intro tranziția rămâne scurtă, iar fără secțiuni se folosește lungimea aleasă',()=>{
  assert.equal(advise(from(),to({parts:parts(['full',0,200],['outro',200,240])}),64).beats,16)
  const plain = advise(from({parts:[]}),to({parts:[]}),32)
  assert.deepEqual([plain.start,plain.beats,plain.reason,plain.lands],[224,32,'end',false])
})

test('după ce a trecut ieșirea, sfatul sare cu câte o frază și se scurtează cât mai încape',()=>{
  const at = time=>advise(from({time}),to(),16)
  assert.deepEqual([at(207).start,at(207).beats],[216,32])
  assert.equal(at(211).start,216)
  assert.deepEqual([at(225).start,at(225).beats],[232,16])
  assert.equal(at(239),undefined)
})

test('locul ales de mână rămâne, iar tempoul se socotește și la viteza curentă',()=>{
  const hand = advise(from(),to({time:8,parts:parts(['intro',0,16],['full',16,240])}),16)
  assert.deepEqual([hand.entry,hand.beats],[8,16])
  const fast = advise(from({rate:1.05}),to(),16)
  assert.ok(Math.abs(fast.change-.05)<1e-9)
  assert.equal(fast.beats,32)
  // Half time: the same transition covers half as many beats of the second track.
  const half = advise(from(),to({beat:{bpm:60,offset:0,bar:0},parts:parts(['intro',0,32],['full',32,240])}),16)
  assert.ok(half.beats===64 && half.lands)
})

test('fără măsură sau cu tempouri depărtate nu se dă niciun sfat',()=>{
  assert.equal(advise(from({beat:{bpm:120,offset:0}}),to(),16),undefined)
  assert.equal(advise(from(),to({beat:undefined}),16),undefined)
  // The track that has just left is not advised again.
  assert.equal(advise(from(),to({time:200}),16),undefined)
  assert.equal(advise(from(),to({beat:{bpm:140,offset:0,bar:0}}),16),undefined)
})

const ready = (queue=[])=>{
  const show = stage(queue,{first:song('a',{beat})})
  show.load(1,song('b',{beat}))
  show.decks[0].media.currentTime = 10
  return show
}
const plan = {to:1,id:'b',from:'a',start:20,entry:4,beats:16}

test('Fă-o face o singură tranziție, la locul ei, și lasă Sidelist în pace',async()=>{
  const show = ready([song('c')])
  show.decks[1].media.currentTime = 35
  show.driver.perform(plan)
  await show.run(3)
  assert.equal(show.driver.read().once,true)
  assert.equal(show.phase(),'ready')
  assert.equal(show.decks[1].track.id,'b')
  await show.run(20,()=>show.phase()==='mixing')
  const at = show.decks[0].media.currentTime
  assert.ok(at>=20 && at<20.5,'a pornit la '+at)
  assert.ok(Math.abs(show.decks[1].media.currentTime-4)<.5)
  await show.run(9)
  assert.equal(show.phase(),'off')
  assert.equal(show.driver.read().once,undefined)
  assert.equal(show.position(),1)
  assert.deepEqual(show.decks.map(({media})=>media.paused),[true,false])
  assert.deepEqual([show.queue(),show.decks[0].track.id],[['c'],'a'])
  // The next start is an ordinary AutoMix again.
  show.driver.start()
  await show.run(1)
  assert.equal(show.driver.read().once,undefined)
})

test('tranziția aleasă se anulează la o altă piesă sau după un salt și așteaptă în pauză',async()=>{
  const jumped = ready()
  jumped.driver.perform(plan)
  jumped.decks[0].media.currentTime = 30
  await jumped.run(1)
  assert.equal(jumped.phase(),'off')
  assert.match(jumped.said.at(-1),/ai trecut/)
  assert.ok(jumped.decks[1].media.paused)
  const other = ready()
  other.driver.perform(plan)
  other.load(1,song('x',{beat}))
  await other.run(1)
  assert.match(other.said.at(-1),/s-a schimbat piesa/)
  const resting = ready()
  resting.driver.perform(plan)
  resting.decks[0].media.paused = true
  await resting.run(2)
  assert.equal(resting.phase(),'paused')
  resting.decks[0].media.paused = false
  await resting.run(1)
  assert.equal(resting.phase(),'ready')
  resting.driver.skip()
  await resting.run(1)
  assert.equal(resting.phase(),'mixing')
})

test('o piesă care nu pornește încheie tranziția fără să oprească muzica',async()=>{
  const show = ready([song('c')])
  show.decks[1].track.refuses = true
  show.driver.perform(plan)
  await show.run(12)
  assert.equal(show.phase(),'off')
  assert.equal(show.decks[0].media.paused,false)
  assert.equal(show.decks[1].track.id,'b')
})
