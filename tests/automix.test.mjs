import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blend, edges, entry } from '../packages/automix/plan.ts'
import { beat, song, stage } from './helpers/stage.mjs'

test('Marginile ocolesc liniștea, iar intrarea cade pe o bătaie',()=>{
  const peaks = [0,0,1,200,90,200,3,0,0,0]
  assert.deepEqual(edges(peaks,10),{start:3,end:6})
  assert.deepEqual(edges(undefined,9),{start:0,end:9})
  assert.deepEqual(edges([0,0],9),{start:0,end:9})
  assert.equal(entry(3.1),3.1)
  assert.equal(entry(3.1,{bpm:120,offset:.2}),3.2)
  assert.equal(entry(0,{bpm:120,offset:.1}),.6)
})

test('Lungimea vine din bătăi și scade fără SYNC sau la piese scurte',()=>{
  const part = more=>({beat,rate:1,duration:300,...more})
  assert.deepEqual(blend(part(),part(),16),{synced:true,seconds:8})
  assert.deepEqual(blend(part({rate:1.1}),part(),32),{synced:true,seconds:32*60/132})
  assert.deepEqual(blend(part(),part({beat:{bpm:150,offset:0}}),32),{synced:false,seconds:6})
  assert.deepEqual(blend(part({beat:undefined}),part(),8),{synced:false,seconds:4})
  assert.equal(blend(part(),part({duration:9}),64).seconds,3)
})

test('Setul trece prin toate piesele și se încheie singur',async()=>{
  const show = stage([song('b'),song('c',{beat:{bpm:126,offset:0}})],{first:song('a')})
  show.driver.start()
  await show.run(1)
  assert.equal(show.decks[1].track.id,'b')
  assert.deepEqual(show.queue(),['b','c'])
  await show.run(70,()=>show.phase()==='mixing')
  assert.ok(Math.abs(show.decks[0].media.currentTime-52)<.5)
  assert.deepEqual(show.queue(),['c'])
  await show.run(9)
  assert.equal(show.position(),1)
  assert.ok(show.decks[0].media.paused)
  assert.equal(show.decks[0].track.id,'c')
  await show.run(60,()=>show.phase()==='mixing')
  await show.run(9)
  const rate = show.decks[0].media.defaultPlaybackRate
  assert.ok(rate>.95 && rate<1,'piesa revine treptat la tempoul ei')
  await show.run(17)
  assert.equal(show.decks[0].media.defaultPlaybackRate,1)
  assert.equal(show.phase(),'empty')
  await show.run(60)
  assert.equal(show.phase(),'off')
  assert.match(show.said.at(-1),/nu mai sunt piese/)
})

test('Pornește și de pe pauză, iar fără piese doar explică',async()=>{
  const empty = stage([])
  empty.driver.start()
  assert.equal(empty.phase(),'off')
  assert.match(empty.said[0],/Adaugă piese/)
  const show = stage([song('a'),song('b')])
  show.driver.start()
  await show.run(1)
  assert.equal(show.decks[0].media.paused,false)
  assert.equal(show.position(),-1)
  assert.equal(show.decks[1].track.id,'b')
  show.decks[0].media.paused = true
  await show.run(5)
  assert.equal(show.phase(),'paused')
  assert.ok(show.decks[1].media.paused)
})

test('Crossfaderul atins și pauza redau controlul',async()=>{
  for (const [act,reason] of [[show=>show.place(.1),/crossfaderul/],[show=>show.decks[1].media.pause(),/pauză pe deck B/]]) {
    const show = stage([song('b')],{first:song('a')})
    show.driver.start()
    await show.run(60,()=>show.phase()==='mixing')
    await show.run(2)
    act(show)
    await show.run(1)
    assert.equal(show.phase(),'off')
    assert.match(show.said.at(-1),reason)
    assert.equal(show.decks[0].media.paused,false)
  }
})

test('Piesele care nu pornesc sunt sărite fără să oprească muzica',async()=>{
  const show = stage([song('x',{missing:true}),song('y',{broken:true}),song('z',{refuses:true}),song('b')],{first:song('a')})
  show.driver.start()
  await show.run(2)
  assert.equal(show.decks[1].track.id,'z')
  await show.run(70,()=>show.decks[1].track.id==='b' && show.phase()==='mixing')
  await show.run(10)
  assert.equal(show.decks[1].track.id,'b')
  assert.equal(show.decks[1].media.paused,false)
  assert.equal(show.said.filter(text=>/a sărit/.test(text)).length,2)
})

test('Ordinea schimbată se vede, iar piesa pusă de mână are prioritate',async()=>{
  const show = stage([song('b'),song('c')],{first:song('a')})
  show.driver.start()
  await show.run(1)
  show.set([song('c'),song('b')])
  await show.run(1)
  assert.equal(show.decks[1].track.id,'c')
  show.load(1,song('mine'))
  show.decks[1].media.currentTime = 12
  await show.run(1)
  assert.equal(show.driver.read().next,'Piesa mine')
  show.driver.skip()
  await show.run(1)
  assert.equal(show.phase(),'mixing')
  assert.ok(show.decks[1].media.currentTime>=12)
  assert.deepEqual(show.queue(),['c','b'])
})

test('Repetarea și două piese pornite pun AutoMix în așteptare',async()=>{
  const show = stage([song('b')],{first:song('a')})
  show.volumes[1] = 0
  show.decks[0].media.loop = true
  show.driver.start()
  await show.run(65)
  assert.equal(show.phase(),'repeat')
  assert.equal(show.driver.read().muted,true)
  show.decks[1].media.paused = false
  await show.run(1)
  assert.equal(show.phase(),'both')
  show.decks[1].media.paused = true
  show.decks[0].media.loop = false
  await show.run(1)
  assert.equal(show.phase(),'ready')
  show.driver.stop()
  assert.equal(show.phase(),'off')
  assert.equal(show.decks[0].media.paused,false)
})

test('Tranziția pornește pe prima bătaie a măsurii, iar fără măsură rămâne pe bătaie',async()=>{
  // Bars of the first track begin at 0.7, 2.7, 4.7 and so on. The next track opens at 1.5.
  const first = song('a',{beat:{bpm:120,offset:.2,bar:.7}}), second = song('b',{beat:{bpm:120,offset:0,bar:1.5}})
  const show = stage([second],{first})
  show.driver.start()
  await show.run(2)
  assert.equal(show.driver.read().bars,true)
  await show.run(70,()=>show.phase()==='mixing')
  const at = show.decks[0].media.currentTime
  assert.ok(at>=50.7 && at<50.95,'a pornit la '+at)
  assert.ok(Math.abs(show.decks[1].media.currentTime-1.5)<.25)
  assert.ok(show.matched.length && show.matched.every(value=>value===true))
  const plain = stage([song('b')],{first})
  plain.driver.start()
  await plain.run(70,()=>plain.phase()==='mixing')
  assert.ok(Math.abs(plain.decks[0].media.currentTime-52)<.3)
  assert.ok(plain.matched.every(value=>value===false))
})
