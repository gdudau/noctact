import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registry } from '../packages/connections/registry.cjs'
import { describe } from '../packages/connections/contract.cjs'
import { createConnections } from '../packages/connections/store.ts'
import { asTrack } from '../packages/connections/model.ts'
import { pack, parse } from '../packages/session/session.ts'
import { parse as manifest } from '../packages/extension-host/manifest.cjs'

// A second, invented service. Whatever works with it does not depend on Jellyfin.
function fake(id,patch={}) {
  let live, saved = {}
  const source = {
    login:async(server,user)=>{live = {server,user,token:'secret'}},
    resume:async()=>{live = saved},credentials:()=>live,detach:()=>{live = undefined},logout:async()=>{live = undefined;return true},
    list:async query=>({tracks:[{id:'s/1',noteKey:id+':1',name:query||'Unu',size:5}],total:1}),
    recall:async keys=>keys.map(key=>({id:'s/1',noteKey:key,name:'Unu',size:5})),
    audio:async(track,method,range)=>new Response(id+track,{status:range?206:200,headers:{'set-cookie':'x'}}),...patch}
  const store = {load:()=>saved,save:(value,remember)=>{saved = remember ? value : {}},drop:()=>{saved = {...saved,token:undefined}},forget:()=>{saved = {}}}
  return {id,name:id.toUpperCase(),orders:['name'],source,store}
}
const bridge = sources=>({list:async()=>sources.list(),call:async(...args)=>sources.call(...args)})
const wait = ms=>new Promise(done=>setTimeout(done,ms))

test('contractul cere funcțiile unei surse și refuză nume rezervate',()=>{
  assert.deepEqual(describe(fake('unu')),{id:'unu',provider:'unu',title:'UNU',orders:['name'],
    login:{server:'required',user:true,password:true},related:false,playlists:false})
  assert.throws(()=>describe(fake('local')),/Identificator/)
  assert.throws(()=>describe(fake('../x')),/Identificator/)
  assert.throws(()=>describe(fake('unu',{audio:undefined})),/nu oferă audio/)
  assert.throws(()=>describe({...fake('unu'),orders:['bpm']}),/Ordine/)
  assert.throws(()=>registry([fake('unu'),fake('unu')]),/există deja/)
})

test('două surse funcționează una lângă alta, cu adrese și sunet separate',async()=>{
  const sources = registry([fake('unu'),fake('doi')])
  const [first] = (await sources.call('doi','list','')).tracks
  const track = asTrack('doi',first,false)
  assert.deepEqual([track.id,track.url,track.source],['doi:s/1','deckmedia://doi/s/1','doi'])
  assert.equal(await (await sources.audio(track.id)).text(),'dois/1')
  for (const id of ['17','necunoscut:1',':x']) assert.equal(sources.audio(id),undefined)
  const response = await sources.respond(new Request(track.url,{headers:{range:'bytes=0-'}}))
  assert.deepEqual([response.status,response.headers.get('set-cookie')],[206,null])
  assert.equal((await sources.respond(new Request('deckmedia://trei/s/1'))).status,404)
})

test('interfața poate cere doar funcțiile permise',async()=>{
  const sources = registry([fake('unu')])
  for (const method of ['credentials','audio','detach','resume','constructor','playlists','leave'])
    assert.throws(()=>sources.call('unu',method),/necunoscută/)
  assert.throws(()=>sources.call('altul','list'),/necunoscută/)
  const status = await sources.call('unu','login','https://a','DJ','pw',true)
  assert.ok(status.connected && !JSON.stringify(status).includes('secret'))
})

test('starea fiecărei conexiuni este separată, iar piesele în redare opresc deconectarea',async()=>{
  const store = createConnections(bridge(registry([fake('unu'),fake('doi')])))
  const online = ()=>store.snapshot().filter(item=>item.connected).map(item=>item.id)
  await store.start()
  assert.deepEqual(store.snapshot().map(item=>item.busy),[false,false])
  await store.login('doi','https://a','DJ','pw',true)
  assert.deepEqual(online(),['doi'])
  assert.deepEqual([store.name('doi'),store.name(),store.name('scos')],['DOI','Local','scos'])
  store.guard(id=>id!=='doi')
  await store.leave('doi')
  assert.match(store.find('doi').error,/piesele DOI/)
  store.guard(()=>true)
  await store.leave('doi')
  assert.deepEqual(online(),[])
})

test('un server oprit se reîncearcă până răspunde',async()=>{
  let tries = 0
  const api = {list:async()=>[{id:'unu',provider:'unu',title:'UNU',orders:[]}],
    call:async()=>({saved:true,connected:++tries>2,error:tries>2?'':'oprit'})}
  const store = createConnections(api,{again:10})
  await store.start()
  assert.equal(store.find('unu').error,'oprit')
  for (let i=0;i<50 && !store.find('unu').connected;i++) await wait(10)
  assert.equal(store.find('unu').connected,true)
  await wait(40)
  assert.equal(tries,3)
})

test('sesiunile salvate înainte de 0.17 își păstrează piesele Jellyfin',()=>{
  const old = {decks:[{track:{id:'cont:audio:x',name:'R',remote:true},time:9}],queue:[{id:'5',name:'L'}]}
  const {decks,queue} = parse(JSON.stringify(old))
  assert.deepEqual(decks[0].track,{id:'cont:audio:x',name:'R',source:'jellyfin'})
  assert.deepEqual(queue,[{id:'5',name:'L'}])
  const item = pack({id:'doi:s/1',noteKey:'doi:1',name:'U',source:'doi'})
  assert.deepEqual(parse(JSON.stringify({queue:[item]})).queue,[item])
})

test('categoria lipsă înseamnă instrument, iar cele nepotrivite sunt refuzate clar',()=>{
  const base = {apiVersion:2,id:'demo.test',name:'T',description:'T',version:'1.0.0',main:'index.js',permissions:[],commands:[{id:'a',title:'A'}]}
  const read = kind=>manifest(JSON.stringify({...base,kind}),'x').info.kind
  assert.equal(read(),'tool')
  assert.equal(read('tool'),'tool')
  assert.throws(()=>read('source'),/descrierea conexiunii/)
  assert.throws(()=>read('language'),/doar texte/)
  assert.throws(()=>read('toString'),/necunoscută/)
})
