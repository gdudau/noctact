import test from 'node:test'
import assert from 'node:assert/strict'
import {compare,enough,tempoChange} from '../packages/advisor/score.ts'
import {followers,most,propose} from '../packages/advisor/next.ts'
import {addressed,candidate,known} from '../packages/advisor/far.ts'
import {heardDeck} from '../packages/advisor/useHeard.ts'

const song = (id,bpm,musicalKey,more={})=>({id,name:'Piesa '+id,artist:'Artist '+id,file:{size:1},bpm,musicalKey,...more})
const current = song('x',126,'8A')
const heard = {bpm:126,key:'8A'}
const names = (tracks,more={})=>propose({current,heard,tracks,plays:[],skip:new Set(),...more}).map(({track})=>track.id)

test('tempoul se compară și la jumătate sau dublu, în limita de 8%',()=>{
  assert.equal(tempoChange(174,87),0)
  assert.equal(tempoChange(87,174),0)
  assert.ok(Math.abs(tempoChange(126,120)-.05)<1e-9)
  assert.ok(compare(heard,{bpm:117}))
  assert.equal(compare(heard,{bpm:115}),undefined)
  assert.equal(compare(heard,{bpm:null}),undefined)
  assert.equal(compare({key:'8A'},{bpm:126}),undefined)
})

test('o tonalitate necunoscută stă între una potrivită și una diferită',()=>{
  const score = key=>compare(heard,{bpm:126,key}).score
  assert.ok(score('9A')>score(null) && score(null)>score('3B'))
  assert.equal(compare(heard,{bpm:126,key:null}).reasons.harmony,null)
  // The same tempo alone is not a good match when the keys clash.
  assert.ok(score('3B')<enough && score(null)>enough)
})

test('ratingul și alegerile din seturile trecute urcă o piesă',()=>{
  assert.deepEqual(names([song('a',126,'8A'),song('b',126,'8A',{rating:5}),song('c',126,'8A',{rating:1})]),['b','a','c'])
  const play = (part,key,id)=>({id,part,key,played:id})
  // The newest first: x then b in two sets. The start of another set does not follow x.
  const plays = [play(3,'a',6),play(2,'b',5),play(2,'x',4),play(1,'c',3),play(1,'b',2),play(1,'x',1)]
  assert.deepEqual([...followers(plays,'x')],[['b',2]])
  assert.deepEqual(names([song('a',126,'8A'),song('b',126,'8A')],{plays}),['b','a'])
})

test('direcția energiei schimbă ordinea, dar nu trece înaintea tempoului și a tonalității',()=>{
  const now = {bpm:126,key:'8A',energy:5}
  const tracks = [song('jos',126,'8A',{energy:3}),song('la fel',126,'8A',{energy:5}),song('sus',126,'8A',{energy:7}),song('altfel',118,'3B',{energy:7})]
  const first = direction=>names(tracks,{heard:now,direction})[0]
  assert.deepEqual(['keep','raise','lower'].map(first),['la fel','sus','jos'])
  assert.equal(names(tracks,{heard:now,direction:'raise'}).at(-1),'altfel')
  // Without an estimate the direction neither helps nor hurts.
  assert.equal(compare(now,{bpm:126,key:'8A'}).reasons.lift,null)
  const unknown = compare({...now,energy:null},{bpm:126,key:'8A',energy:7})
  assert.equal(unknown.score,compare({...now,energy:null},{bpm:126,key:'8A',energy:7},{direction:'lower'}).score)
})

test('piesele redate, lipsă sau indisponibile nu sunt propuse',()=>{
  const tracks = [song('a',126,'8A'),song('b',126,'8A',{missing:true}),song('c',126,'8A',{away:'offline'}),current,song('d',126,'8A')]
  assert.deepEqual(names(tracks,{skip:new Set(['x','a'])}),['d'])
})

test('altă versiune a aceleiași piese nu ocupă un loc, iar artistul curent nu umple lista',()=>{
  const copy = {name:'Lady (Radio Edit)',artist:'Modjo'}
  const tracks = [song('a',126,'8A',{name:'Lady',artist:'Modjo'}),song('b',126,'8A',copy),
    song('c',126,'8A',{name:'Piesa x (Club Mix)',artist:'Artist x'}),song('d',126,'8A',{artist:'Artist x'}),song('e',126,'8A')]
  assert.deepEqual(names(tracks),['a','e','d'])
})

test('20.000 de piese se compară sub 50 ms, iar lista are cel mult zece',t=>{
  const tracks = Array.from({length:20000},(_,i)=>song('t'+i,70+i%110,(i%12+1)+(i%2?'A':'B'),{rating:i%6}))
  names(tracks)
  const times = Array.from({length:7},()=>{
    const start = performance.now()
    assert.equal(names(tracks).length,most)
    return performance.now()-start
  }).sort((a,b)=>a-b)
  t.diagnostic('mediana '+times[3].toFixed(1)+' ms')
  assert.ok(times[3]<50,times.join(' '))
})

test('deck-ul auzit rămâne același la mijlocul tranziției',()=>{
  const state = (a,b,crossfader)=>({decks:[a,b].map(value=>({id:value===null ? undefined : 'x',playing:!!value})),mixer:{crossfader}})
  assert.equal(heardDeck(state(null,null,0),0),undefined)
  assert.equal(heardDeck(state(null,false,-1),0),1)
  assert.equal(heardDeck(state(true,false,1),1),0)
  assert.equal(heardDeck(state(true,true,.1),0),0)
  assert.equal(heardDeck(state(true,true,.1),1),1)
  assert.equal(heardDeck(state(true,true,.8),0),1)
  assert.equal(heardDeck(state(true,true,-.8),1),0)
})

const scope = 'a'.repeat(64), key = id=>scope+':audio:'+id
const row = (id,more={})=>({key:key(id),source:'jellyfin',name:'Server '+id,artist:'S '+id,album:null,duration:200,bpm:126,musicalKey:'8A',userKey:null,energy:5,...more})
const facts = (rows,{guests=[],scopes=[scope],choices={},ratings=new Map()}={})=>known(rows,guests,scopes,choices,ratings)

test('piesele analizate de pe servere sunt propuse alături de cele locale',()=>{
  const far = facts([row('1'),row('2',{bpm:90}),row('3',{musicalKey:'3B'})])
  const pool = [song('a',126,'8A',{rating:5}),...Array.from(far.values(),candidate)]
  assert.deepEqual(names(pool),['a',key('1'),key('3')])
  // Played tracks are remembered by the same key.
  assert.deepEqual(names(pool,{skip:new Set([key('1')])}),['a',key('3')])
  // Of two equal copies the local one is proposed.
  assert.deepEqual(names([song('a',126,'8A',{name:'Server 1',artist:'S 1'}),candidate(far.get(key('1')))]),['a'])
})

test('un server deconectat nu propune nimic, iar alegerile utilizatorului trec înaintea analizei',()=>{
  assert.equal(facts([row('1')],{guests:[row('2')],scopes:[]}).size,0)
  const far = facts([row('1',{bpm:null}),row('2',{userKey:'5B'})],{guests:[row('1',{bpm:125}),row('4')],
    choices:{[key('1')]:'9A',[key('2')]:null},ratings:new Map([[key('1'),4]])})
  assert.equal(far.size,3)
  const [one,two] = ['1','2'].map(id=>candidate(far.get(key(id))))
  assert.deepEqual([one.bpm,one.musicalKey,one.rating],[125,'9A',4])
  assert.equal(two.musicalKey,'8A')
})

test('o piesă dispărută de pe server lasă locul următoarei, iar cele fără adresă rămân inactive',()=>{
  const far = facts(['1','2','3'].map(id=>row(id)))
  const chosen = [...Array.from(far.values(),guest=>({track:candidate(guest)})),{track:song('a',126,'8A')}]
  const answers = {[key('1')]:{away:'gone'},[key('2')]:{id:'jellyfin:s/2',url:'deckmedia://2'},[key('3')]:{away:'busy'}}
  const list = addressed(chosen,far,guest=>answers[guest.key],3)
  assert.deepEqual(list.map(({track})=>track.url??track.away??track.id),['deckmedia://2','busy','a'])
})

test('un catalog de 21.000 de piese se pregătește și se compară repede',t=>{
  const rows = Array.from({length:21000},(_,i)=>row('t'+i,{bpm:70+i%110,musicalKey:(i%12+1)+(i%2?'A':'B')}))
  const run = ()=>{
    const start = performance.now()
    assert.equal(names(Array.from(facts(rows).values(),candidate)).length,most)
    return performance.now()-start
  }
  run()
  const times = Array.from({length:7},run).sort((a,b)=>a-b)
  t.diagnostic('mediana '+times[3].toFixed(1)+' ms')
  assert.ok(times[3]<200,times.join(' '))
})
