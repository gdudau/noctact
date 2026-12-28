import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createBass} from '../packages/audio/bass.ts'
import {middle} from '../packages/automix/plan.ts'
import {song,stage} from './helpers/stage.mjs'

const close = (a,b,limit=1e-6)=>assert.ok(Math.abs(a-b)<=limit,a+' ≠ '+b)

test('basul se schimbă la mijloc, pe început de măsură sau pe bătaie',()=>{
  const beat = {bpm:120,offset:.2,bar:.7}
  close(middle(beat,1,50.8,8),3.9)
  close(middle({bpm:120,offset:.2},1,50.8,8),3.9)
  close(middle({bpm:120,offset:.2},1,50.8,6),2.9)
  // At a faster playback the same beat arrives sooner.
  close(middle(beat,1.25,50.7,6.4),3.2)
  assert.equal(middle(beat,1,50.8,.1),0)
})

test('schimbul este programat pe ceasul audio, iar revenirea anulează tot',()=>{
  const calls = []
  const param = side=>Object.fromEntries(['setValueAtTime','setTargetAtTime','cancelScheduledValues','cancelAndHoldAtTime']
    .map(name=>[name,(...values)=>calls.push([name,side,...values])]))
  const bass = createBass({currentTime:10},[param(0),param(1)])
  bass.hush(1)
  bass.swap(0,1,4)
  const swap = calls.filter(([name])=>name==='setTargetAtTime')
  assert.deepEqual(swap.map(([,side,value])=>[side,value]),[[0,-30],[1,0]])
  assert.ok(swap.every(([,,,at])=>at>13.9 && at<14))
  assert.ok(swap[0][3]===swap[1][3])
  calls.length = 0
  bass.restore()
  assert.deepEqual(calls.map(([name,side,value])=>[name,side,value]),[['cancelAndHoldAtTime',0,10],['setTargetAtTime',0,0],['cancelAndHoldAtTime',1,10],['setTargetAtTime',1,0]])
})

test('AutoMix aduce piesa nouă fără bas și îl redă la final',async()=>{
  const show = stage([song('b')],{first:song('a')})
  show.driver.start()
  await show.run(70,()=>show.bass.length>=2)
  const [hush,swap] = show.bass
  assert.deepEqual(hush,['hush',1])
  assert.deepEqual(swap.slice(0,3),['swap',0,1])
  close(swap[3],4,.3)
  await show.run(9)
  assert.deepEqual(show.bass.slice(2),[['restore']])
})

test('basul revine și când tranziția este întreruptă sau piesa nu pornește',async()=>{
  const show = stage([song('b')],{first:song('a')})
  show.driver.start()
  await show.run(70,()=>show.phase()==='mixing')
  await show.run(1)
  show.place(.1)
  await show.run(1)
  assert.equal(show.phase(),'off')
  assert.deepEqual(show.bass.at(-1),['restore'])
  const broken = stage([song('z',{refuses:true})],{first:song('a')})
  broken.driver.start()
  await broken.run(56)
  assert.deepEqual(broken.bass,[['hush',1],['restore']])
})

test('fără SYNC sau cu opțiunea oprită, basul rămâne neatins',async()=>{
  for (const [next,options] of [[song('b',{beat:{bpm:150,offset:0}})],[song('b'),{swaps:false}]]) {
    const show = stage([next],{first:song('a'),...options})
    show.driver.start()
    await show.run(62)
    assert.equal(show.decks[1].track.id,'b')
    assert.ok(show.bass.every(([name])=>name==='restore'))
  }
})
