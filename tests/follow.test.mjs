import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createFollow } from '../packages/audio/follow.ts'
import { beatJump, rollPart } from '../packages/audio/loops.mjs'
import { gather } from '../packages/library/gather.ts'

// Two tracks that move with an invented clock. Corrections act like those of the deck.
function pair({beat={bpm:126,offset:.2},master={bpm:120,offset:.1},deaf=false}={}) {
  let clock = 0
  const side = (time,rate=1)=>({paused:false,seeking:false,preservesPitch:true,currentTime:time,defaultPlaybackRate:rate})
  const media = side(10,120/126), other = side(20)
  const state = {beat,master,steady:true}, log = []
  let left = 0
  const follow = createFollow({pair:()=>({media,other,...state}),now:()=>clock*1000,
    bend:rate=>{media.defaultPlaybackRate = rate},
    nudge:error=>{log.push('nudge');left = deaf ? 0 : error},
    jump:error=>{log.push('jump');media.currentTime += deaf ? 0 : error}})
  const error = ()=>{
    const beats = (item,{bpm,offset})=>(item.currentTime-offset)*bpm/60
    const gap = beats(other,state.master)-beats(media,state.beat)
    return (gap-Math.round(gap))*60/state.beat.bpm
  }
  function run(seconds) {
    let fine = true
    for (let i=0;i<seconds*20;i++) {
      clock += .05
      for (const item of [media,other]) if (!item.paused) item.currentTime += .05*item.defaultPlaybackRate
      const step = Math.sign(left)*Math.min(Math.abs(left),.05*.05*media.defaultPlaybackRate)
      left -= step
      if (!media.paused) media.currentTime += step
      fine = follow.tick() && fine
    }
    return fine
  }
  return {media,other,state,log,follow,run,error}
}

test('SYNC continuu urmează tempoul și readuce bătăile împreună',()=>{
  const show = pair()
  assert.ok(show.run(4))
  assert.ok(Math.abs(show.error())<.015)
  show.other.defaultPlaybackRate = 1.05
  assert.ok(show.run(4))
  assert.ok(Math.abs(show.media.defaultPlaybackRate-1.05*120/126)<1e-9)
  assert.ok(Math.abs(show.error())<.015)
  show.other.defaultPlaybackRate = 1
  show.run(4)
  // A small drift is recovered by speed, a large one with a single jump.
  show.log.length = 0
  show.other.currentTime += .03
  show.run(3)
  assert.deepEqual(show.log,['nudge'])
  show.other.currentTime += .2
  show.run(3)
  assert.equal(show.log.filter(name=>name==='jump').length,1)
  assert.ok(Math.abs(show.error())<.015)
})

test('la tempoul natural corecția este un salt, iar un fișier imprecis nu este corectat la nesfârșit',()=>{
  const beat = {bpm:120,offset:.1}
  const show = pair({beat,master:beat})
  show.media.defaultPlaybackRate = 1
  show.run(3)
  show.log.length = 0
  show.other.currentTime += .04
  show.run(3)
  assert.deepEqual(show.log,['jump'])
  assert.ok(Math.abs(show.error())<.006)
  const stuck = pair({beat,master:beat,deaf:true})
  stuck.media.defaultPlaybackRate = 1
  stuck.media.currentTime += .04
  stuck.run(20)
  assert.equal(stuck.log.length,3)
  stuck.other.currentTime += .1
  stuck.run(3)
  assert.ok(stuck.log.length>3)
})

test('fără key lock, SYNC corectează și abaterile mici la tempo schimbat',()=>{
  for (const preservesPitch of [true,false]) {
    const show = pair()
    show.media.preservesPitch = preservesPitch
    show.run(4)
    show.log.length = 0
    show.other.currentTime += .01-show.error()
    show.run(3)
    assert.deepEqual(show.log,preservesPitch ? [] : ['nudge'])
  }
})

test('deck-ul auzit singur nu își schimbă tempoul cât celălalt este pregătit',()=>{
  const show = pair()
  show.other.paused = true
  show.other.defaultPlaybackRate = 1.1
  show.run(1)
  assert.equal(show.media.defaultPlaybackRate,120/126)
  show.media.paused = true
  show.run(1)
  assert.ok(Math.abs(show.media.defaultPlaybackRate-1.1*120/126)<1e-9)
})

test('poziția aleasă din jog rămâne, iar buclele manuale nu sunt corectate',()=>{
  const show = pair()
  show.run(4)
  show.follow.shift()
  show.media.currentTime += .04
  show.log.length = 0
  show.run(5)
  assert.deepEqual(show.log,[])
  assert.ok(Math.abs(Math.abs(show.error())-.04)<.008)
  show.state.steady = false
  show.media.currentTime += .1
  show.run(3)
  assert.deepEqual(show.log,[])
})

test('SYNC continuu anunță tempourile care nu se mai pot potrivi',()=>{
  const show = pair()
  assert.ok(show.run(1))
  show.state.beat = undefined
  assert.ok(show.run(1))
  show.state.beat = {bpm:150,offset:0}
  assert.equal(show.run(1),false)
})

test('beat jump sare cu bătăi întregi și se oprește la capetele piesei',()=>{
  const beat = {bpm:120,offset:.1}
  assert.equal(beatJump(10,60,beat,4),12)
  assert.equal(beatJump(10,60,beat,-16),2)
  assert.equal(beatJump(1.2,60,beat,-16),.19999999999999996)
  assert.equal(beatJump(.2,60,beat,-4),undefined)
  assert.equal(beatJump(59.8,60,beat,1),undefined)
  assert.equal(beatJump(10,60,undefined,4),undefined)
})

test('loop roll se închide pe grilă, la tempoul auzit',()=>{
  const part = rollPart(10.35,{bpm:120,offset:.1},1/2,1.25)
  assert.ok(Math.abs(part.length-.2)<1e-9)
  // The next half beat of the grid is at 10.6.
  assert.ok(Math.abs(part.wait-.2)<1e-9 || Math.abs(part.wait)<1e-6)
  assert.ok(Math.abs(rollPart(10.4,{bpm:120,offset:.1},1,1).wait-.2)<1e-9)
})

test('un playlist trimis în Sidelist păstrează ordinea și lasă pe dinafară ce nu se poate reda',async()=>{
  const list = {id:1,name:'Mixt',tracks:['a','s1:x','lost','s2:y','s1:z','b'],guests:['s1:x','s2:y','s1:z'].map(key=>({key,source:'jellyfin',name:key}))}
  const local = [{id:'b',name:'b'},{id:'a',name:'a'},{id:'lost',name:'l',missing:true}]
  const asked = []
  const {found,left} = await gather(list,local,[{id:'home',scope:'s1',connected:true},{id:'away',scope:'s2',connected:false}],async(id,keys)=>{
    asked.push([id,keys])
    return [{id:'r-x',noteKey:'s1:x',name:'x',url:'u'}]
  })
  assert.deepEqual(asked,[['home',['s1:x','s1:z']]])
  assert.deepEqual(found.map(track=>track.id),['a','r-x','b'])
  assert.equal(left,3)
  const broken = await gather(list,local,[{id:'home',scope:'s1',connected:true}],async()=>{throw Error('oprit')})
  assert.deepEqual(broken.found.map(track=>track.id),['a','b'])
})
