import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blank, createMemory, pack, parse, storage, weave } from '../packages/session/session.ts'
import { css, fit, most, press, usual } from '../packages/ui/split.ts'
import { service } from './helpers/source.mjs'

const { client } = await service('jellyfin')
function disk(initial) {
  const data = new Map(initial ? [[storage,initial]] : [])
  return {data,getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)}
}
const place = {track:{id:'t1',name:'Unu'},time:61.5,rate:1.04,cue:12,repeat:true}

test('sesiunea salvată se citește la fel la următoarea pornire',()=>{
  const store = disk()
  const memory = createMemory(store,true,0)
  memory.deck(1,place)
  memory.update({queue:[{id:'t2',name:'Doi'}],list:4})
  memory.level('A',35)
  memory.level('cross',-.5)
  memory.flush()
  const {state} = createMemory(store,true)
  assert.deepEqual(state.decks,[null,place])
  assert.deepEqual(state.queue,[{id:'t2',name:'Doi'}])
  assert.deepEqual(state.levels,{A:35,cross:-.5})
  assert.equal(state.list,4)
})

test('opțiunea oprită pornește fără sesiune, iar stocarea indisponibilă nu blochează',()=>{
  const store = disk(JSON.stringify({...blank(),decks:[place,null]}))
  assert.deepEqual(createMemory(store,false).state,blank())
  const broken = {getItem(){throw Error()},setItem(){throw Error()}}
  const memory = createMemory(broken,true,0)
  memory.level('master',20)
  memory.flush()
  assert.equal(memory.state.levels.master,20)
})

test('valorile greșite din sesiune sunt ignorate',()=>{
  for (const raw of [null,'','{','null','[]','{"decks":5,"pads":{},"queue":"x"}']) assert.deepEqual(parse(raw),blank())
  const state = parse(JSON.stringify({
    decks:[{track:{id:'a',name:'A'},time:-3,rate:9,cue:'x',repeat:1},{track:{id:5}}],
    queue:[{id:'b',name:'B',extra:1},null,{id:2}],levels:{A:500,master:0,cross:null},list:-1
  }))
  assert.deepEqual(state.decks,[{track:{id:'a',name:'A'},time:0,rate:1,cue:null,repeat:false},null])
  assert.deepEqual(state.queue,[{id:'b',name:'B'}])
  assert.deepEqual(state.levels,{master:0})
  assert.equal(state.list,0)
})

test('piesele Jellyfin se salvează după cheia stabilă, nu după adresa conexiunii',()=>{
  assert.deepEqual(pack({id:'jellyfin:sesiune/x',noteKey:'cont:audio:x',name:'R',source:'jellyfin',file:{size:1}}),
    {id:'cont:audio:x',name:'R',source:'jellyfin'})
  assert.deepEqual(pack({id:'local',name:'L',file:{size:1}}),{id:'local',name:'L'})
})

test('piesele sosite târziu revin la locul lor în Sidelist',()=>{
  const key = item=>item
  const order = ['a','R','b','S']
  assert.deepEqual(weave(['a','b'],['R','S'],order,key),order)
  assert.deepEqual(weave(['a','b','nou'],['R'],order,key),['a','R','b','nou'])
  assert.deepEqual(weave([],['R','S'],order,key),['R','S'])
  assert.deepEqual(weave(['a','R'],['R'],order,key),['a','R'])
})

test('separatorul respectă limitele ferestrei și comenzile din tastatură',()=>{
  assert.equal(usual(768),200)
  assert.equal(usual(1080),281)
  assert.equal(fit(10,768),174)
  assert.equal(fit(900,768),most(768))
  assert.equal(press('ArrowDown',200,768),212)
  assert.equal(press('ArrowUp',175,768),174)
  assert.equal(press('Enter',240,768),null)
  assert.equal(press('a',240,768),undefined)
  assert.match(css(220),/^clamp\(174px,220px,/)
  // On a touch screen the rows are taller, so an old, lower choice is raised.
  assert.equal(fit(174,529,true),220)
  assert.equal(usual(800,true),256)
  assert.match(css(174,true),/^clamp\(220px,174px,/)
})

test('Jellyfin regăsește doar piesele contului curent, în pachete de 100',async()=>{
  const user = 'a'.repeat(32)
  const calls = []
  const source = client(async url=>{
    if (url.endsWith('AuthenticateByName')) return Response.json({User:{Id:user},AccessToken:'secret'})
    calls.push(new URL(url).searchParams)
    const ids = new URL(url).searchParams.get('Ids')?.split(',') ?? ['b'.repeat(32)]
    return Response.json({Items:ids.map(Id=>({Id,Name:'P',Type:'Audio'})),TotalRecordCount:1})
  })
  await assert.rejects(source.recall(['x']))
  await source.login('https://media.example.test','dj','pw')
  const [{noteKey}] = (await source.list()).tracks
  const scope = noteKey.split(':audio:')[0]
  const keys = Array.from({length:130},(_,i)=>scope+':audio:'+String(i).padStart(32,'0'))
  calls.length = 0
  const found = await source.recall([...keys,keys[0],'alt-cont:audio:'+'c'.repeat(32),scope+':audio:../x',5])
  assert.equal(found.length,130)
  assert.deepEqual(calls.map(params=>params.get('Ids').split(',').length),[100,30])
  assert.equal(calls[0].get('UserId'),user)
  assert.deepEqual(await source.recall('nu'),[])
  assert.notEqual((await source.audio(found[0].id,'GET')).status,404)
})
