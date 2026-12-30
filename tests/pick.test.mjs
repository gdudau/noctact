import test from 'node:test'
import assert from 'node:assert/strict'
import { calm, heading, pick, sway } from '../packages/advisor/pick.ts'
import { followers } from '../packages/advisor/next.ts'
import { reason } from '../packages/history/plays.ts'
import { readOptions } from '../packages/ui/options.ts'
import { stage } from './helpers/stage.mjs'

const song = (id,bpm,more={})=>({id,name:'Piesa '+id,artist:'Artist '+id,file:{size:1},bpm,musicalKey:'8A',energy:5,...more})
const current = song('x',126)
const ask = (tracks,more={})=>pick({current,heard:{bpm:126,key:'8A',energy:5},tracks,plays:[],part:null,skip:new Set(['x']),past:[current],direction:'keep',...more})
const ids = (tracks,more)=>ask(tracks,more).map(({track})=>track.id)

test('același artist vine doar când nu există altul, iar altă versiune a unei piese redate nu vine deloc',()=>{
  const same = song('a',126,{artist:'artist X '}), weaker = song('b',120,{musicalKey:'3B'})
  assert.deepEqual(ids([same,weaker]),['b','a'])
  assert.deepEqual(ids([same]),['a'])
  const heard = song('v',126,{name:'Lady',artist:'Modjo'})
  assert.deepEqual(ids([song('c',126,{name:'Lady (Radio Edit)',artist:'Modjo'}),weaker],{past:[current,heard]}),['b'])
})

test('fără tempo apropiat se alege cel mai apropiat, iar explicația spune asta',()=>{
  const [first,second] = ask([song('departe',100),song('fara',null),song('aproape',112)])
  assert.deepEqual([first.track.id,first.choice.loose,first.choice.bpm],['aproape',true,112])
  assert.equal(second.track.id,'departe')
  assert.equal(ids([song('fara',null)],{heard:{bpm:null}})[0],'fara')
  assert.equal(ask([song('b',126)])[0].choice.loose,undefined)
  assert.deepEqual(ids([song('m',126,{missing:true}),song('o',126,{away:'offline'})]),[])
})

test('o piesă din seturile trecute lasă locul uneia aproape la fel de bune',()=>{
  const plays = [{id:2,part:4,key:'x',played:2},{id:1,part:3,key:'a',played:1}]
  const tracks = [song('a',126),song('b',125)]
  assert.deepEqual(ids(tracks),['a','b'])
  assert.deepEqual(ids(tracks,{plays,part:4}),['b','a'])
  // Much better, it still comes first.
  assert.equal(ids([song('a',126),song('b',118,{musicalKey:'3B'})],{plays,part:4})[0],'a')
})

test('alegerile lui AutoMix nu devin obiceiurile utilizatorului',()=>{
  const play = (id,key,chosen=null)=>({id,part:1,key,played:id,chosen})
  assert.deepEqual([...followers([play(4,'c'),play(3,'x'),play(2,'b','{"bpm":1}'),play(1,'x')],'x')],[['c',1]])
  assert.deepEqual(reason({chosen:'{"bpm":126}'}),{bpm:126})
  for (const chosen of [null,undefined,'{','3']) assert.equal(reason({chosen}),undefined)
})

test('valul urcă, se întoarce la vârf și nu rămâne blocat într-o bibliotecă liniștită',()=>{
  const walk = energies=>{
    let wave = calm
    return energies.map(energy=>(wave = sway(wave,energy)).rising)
  }
  assert.deepEqual(walk([5,7,8,6,5,7]),[true,true,false,false,true,true])
  assert.deepEqual(walk([3,3,3,3,3]).slice(-1),[false])
  assert.equal(walk([null,null,null,null,null]).at(-1),false)
  assert.deepEqual([heading('wave',{rising:false}),heading('wave',calm),heading('keep',calm)],['lower','raise','keep'])
})

test('setările alegerii rezistă la valori greșite',()=>{
  const read = picking=>readOptions(JSON.stringify({picking})).picking
  assert.deepEqual(read({on:true,from:7,shape:'wave'}),{on:true,from:7,shape:'wave'})
  assert.deepEqual(read({on:'da',from:-1,shape:'x'}),{on:false,from:0,shape:'keep'})
  assert.deepEqual(read(undefined),{on:false,from:0,shape:'keep'})
})

test('o oră fără pauze, fără repetări și fără același artist la rând',async()=>{
  const beat = bpm=>({bpm,offset:0,bar:0})
  const library = Array.from({length:120},(_,i)=>song('t'+i,118+i%17,{artist:'Artist '+i%9,musicalKey:(i%12+1)+(i%2 ? 'A' : 'B'),energy:3+i%7,
    length:150+i%60,beat:beat(118+i%17)}))
  const show = stage([],{first:library[0]})
  const past = [library[0]], played = []
  let wave = calm, silent = 0, seconds = 0
  show.driver.start()
  while (seconds<3600) {
    if (show.phase()==='empty') {
      const index = 1-show.driver.read().side, now = show.decks[index].track
      wave = sway(wave,now.energy)
      const [answer] = pick({current:now,heard:{bpm:now.bpm*show.driver.tempo(index),key:now.musicalKey,energy:now.energy},tracks:library,plays:[],part:null,
        skip:new Set(past.map(({id})=>id)),past,direction:heading('wave',wave)})
      assert.ok(answer.choice.bpm && !answer.choice.loose)
      past.push(answer.track)
      show.set([answer.track])
    }
    await show.run(1)
    seconds++
    const heard = show.decks.filter(({media})=>!media.paused)
    if (!heard.length) silent++
    for (const {track} of heard) if (!played.some(({id})=>id===track.id)) played.push(track)
  }
  assert.equal(silent,0)
  assert.ok(played.length>18,played.length+' piese')
  assert.equal(new Set(past.map(({id})=>id)).size,past.length)
  played.slice(1).forEach((track,i)=>assert.notEqual(track.artist,played[i].artist))
  assert.notEqual(show.phase(),'off')
})

test('21.000 de piese se aleg repede, și fără tempo apropiat',t=>{
  const tracks = Array.from({length:21000},(_,i)=>song('t'+i,i%2 ? 70+i%110 : 200))
  const past = Array.from({length:20},(_,i)=>song('p'+i,126))
  for (const heard of [{bpm:126,key:'8A'},{bpm:null}]) {
    const start = performance.now()
    assert.equal(ask(tracks,{heard,past}).length,5)
    const took = performance.now()-start
    t.diagnostic(took.toFixed(0)+' ms')
    assert.ok(took<500,took+' ms')
  }
})
