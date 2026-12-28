import {test} from 'node:test'
import assert from 'node:assert/strict'
import {parse} from '../packages/extension-host/manifest.cjs'
import {hub} from '../packages/connections/hub.cjs'
import {named} from '../packages/connections/model.ts'
import {createConnections} from '../packages/connections/store.ts'
import {invented,service} from './helpers/source.mjs'

const user='a'.repeat(32)
const site='https://muzica.example.test/baza'
const session=`*login(input) {
    const data = yield {path:'/login',method:'POST',json:{pw:input.password}}
    return {userId:'u1',user:input.user,token:data.accessToken}
  },*resume({account}) {return account},*recall() {return {items:[]}},*logout() {return true},`

test('manifestul unei conexiuni declară adresele și nu poate cere permisiuni de instrument',()=>{
  const base={apiVersion:2,kind:'source',id:'ana.muzica',name:'M',description:'M',version:'1.0.0',main:'index.js',source:{}}
  const read=change=>parse(JSON.stringify({...base,...change}),'x').info
  assert.equal(read().source.provider,'ana-muzica')
  assert.equal(read({id:'dga.muzica'}).source.provider,'muzica')
  assert.deepEqual(read({source:{hosts:['a.ro','*.b.ro']}}).source.hosts,['a.ro','*.b.ro'])
  for (const hosts of [['*'],['*.ro'],['10.0.0.1'],['a.ro/x'],['A.ro'],'a.ro'])
    assert.throws(()=>read({source:{hosts}}),/Adrese invalide/)
  assert.throws(()=>read({permissions:['library:read']}),/nu poate avea/)
  assert.throws(()=>read({id:'dga.local'}),/nepotrivit/)
  assert.throws(()=>read({source:{login:{server:'optional'}}}),/Parola cere/)
  assert.throws(()=>read({source:{orders:['bpm']}}),/invalide/)
})

test('parola și tokenul nu ajung la conexiune, dar ajung la server',async()=>{
  const {client}=invented({},session+`*list({account}) {
    const data = yield {path:'/list',headers:{'X-Token':account.token}}
    return {items:[{id:'1',name:JSON.stringify([account,data]),audio:{path:'/a'}}]}
  }`)
  const calls=[]
  const source=client(async(url,options)=>{
    calls.push({url,...options})
    return Response.json(url.endsWith('/login') ? {accessToken:'token-foarte-secret'} : {ecou:'x token-foarte-secret',refreshToken:'altul-secret'})
  })
  await source.login(site,'DJ','parola "mea"')
  assert.equal(JSON.parse(calls[0].body).pw,'parola "mea"')
  const {tracks}=await source.list()
  assert.equal(calls[1].headers['X-Token'],'token-foarte-secret')
  assert.ok(!/secret/.test(tracks[0].name),tracks[0].name)
  assert.ok(tracks[0].name.includes('§'))
})

test('un token scurt rămâne ascuns, iar o conectare fără token este refuzată',async()=>{
  const {client}=invented({},session.replace("user:input.user","user:'v'+data.accessToken")+'*list() {return {items:[]}}')
  const source=client(async()=>Response.json({accessToken:'abc'}))
  await source.login(site,'DJ','pw')
  assert.equal(source.credentials().token,'abc')
  assert.ok(!source.credentials().user.includes('abc'))
  await assert.rejects(client(async()=>Response.json({})).login(site,'DJ','pw'),/invalidă/)
})

test('o conexiune nu iese de pe server și nu trimite secrete în altă parte',async()=>{
  const cases={
    "{path:'/../alt'}":/ieșit/,"{path:'@rau.test/x'}":/invalidă/,"{url:'https://rau.test/'}":/nedeclarată/,
    "{url:'http://bun.test/'}":/nedeclarată/,"{path:'/x',query:{t:input.account.token}}":/adresă/,
    "{url:'https://bun.test/',headers:{t:input.account.token}}":/secret/,"{path:'/x',headers:{Cookie:'a'}}":/antete/,
    "{path:'/x',method:'PUT'}":/metodă/,"{open:'https://bun.test/'}":/nedeclarată/,
    "{url:'https://rau.test/',optional:true}":/nedeclarată/
  }
  for (const [request,reason] of Object.entries(cases)) {
    const calls=[]
    const {client}=invented({hosts:['bun.test'],open:['bun.test']},session+'*list(input) {yield '+request+';return {items:[]}}')
    const source=client(async url=>{calls.push(url);return Response.json({accessToken:'token-secret'})})
    await source.login(site,'DJ','pw')
    await assert.rejects(source.list(),reason,request)
    assert.equal(calls.length,1,request)
  }
})

test('conectarea poate deschide o pagină, aștepta o alegere și fi anulată',async()=>{
  const login=`*login() {
    yield {open:'https://bun.test/intra',message:'Deschis'}
    yield {wait:250}
    const index = yield {choose:[{title:'Unu'},{title:'Doi'}],message:'Alege'}
    const data = yield {url:'https://bun.test/token'}
    return {server:'https://bun.test',userId:'u'+index,user:'DJ',token:data.accessToken}
  },*resume({account}) {return account},*recall() {return {items:[]}},*logout() {return true},*list() {return {items:[]}}`
  const {client}=invented({hosts:['bun.test'],open:['bun.test'],login:{server:'none',user:false,password:false}},login)
  const opened=[]
  let source
  const start=react=>{
    source=client(async()=>Response.json({accessToken:'t'}),'d',{open:url=>opened.push(url),changed:()=>react(source.step())})
    return source.login()
  }
  await start(step=>{if (step?.options) source.answer(1)})
  assert.deepEqual(opened,['https://bun.test/intra'])
  assert.equal(source.credentials().userId,'u1')
  assert.equal(source.step(),undefined)
  await assert.rejects(start(step=>{if (step?.options) source.cancel()}),/anulată/)
})

function desk(packages,fetch) {
  const files=new Map(),disc={index:{}}
  const store=id=>({device:()=>id,load:()=>({...files.get(id),saved:!!files.get(id)?.token}),
    unlock:async ()=>files.get(id)??{},save:async (value,on)=>files.set(id,on?value:{}),
    drop:()=>files.set(id,{}),forget:()=>files.delete(id),erase:()=>files.delete(id)})
  const open=()=>{
    const value=hub({read:()=>disc.index,write:data=>{disc.index=data},store,fetch,open:()=>{}})
    value.sync(packages)
    return value
  }
  return {open,files,disc}
}
const jellyfin=async(url,{headers})=>{
  if (url.endsWith('AuthenticateByName')) return Response.json({User:{Id:user},AccessToken:'token-'+new URL(url).host})
  if (url.includes('/Items?')) return Response.json({TotalRecordCount:1,Items:[{Id:'b'.repeat(32),Name:new URL(url).host,Type:'Audio'}]})
  if (url.includes('/stream')) return new Response(url+headers.Authorization.match(/Token="([^"]+)/)[1])
  return Response.json({Id:user})
}

test('mai multe servere Jellyfin funcționează deodată și revin după repornire',async t=>{
  const item=await service('jellyfin')
  const {open,files,disc}=desk([item],jellyfin)
  const first=open()
  t.after(first.stop)
  assert.deepEqual(first.list().map(({id})=>id),['jellyfin'])
  await first.call('jellyfin','login','https://unu.test','DJ','pw',true)
  assert.equal(first.add('jellyfin'),'jellyfin.n2')
  await assert.rejects(first.call('jellyfin.n2','login','https://unu.test/','DJ','pw',true),/deja conectat/)
  await first.call('jellyfin.n2','login','https://doi.test','DJ','pw',true)
  assert.deepEqual(named(first.list()).map(({name})=>name),['Jellyfin · unu.test','Jellyfin · doi.test'])
  for (const [id,host] of [['jellyfin','unu.test'],['jellyfin.n2','doi.test']]) {
    const {tracks:[track]}=await first.call(id,'list')
    assert.equal(track.name,host)
    const audio=await (await first.respond(new Request('deckmedia://'+id+'/'+track.id))).text()
    assert.ok(audio.startsWith('https://'+host+'/Audio/') && audio.endsWith('token-'+host))
  }
  await first.stop()
  const next=open()
  t.after(next.stop)
  for (const {id} of next.list()) assert.ok((await next.call(id,'restore')).connected)
  await next.remove('jellyfin')
  assert.deepEqual(next.list().map(({id})=>id),['jellyfin.n2'])
  assert.deepEqual([disc.index,[...files.keys()]],[{jellyfin:['jellyfin.n2']},['jellyfin.n2']])
  await next.remove('jellyfin.n2')
  assert.equal(next.list().length,1)
  assert.equal(next.list()[0].connected,false)
})

test('o conexiune dezactivată păstrează conturile, iar una dezinstalată le pierde',async t=>{
  const item=await service('jellyfin')
  const {open,files}=desk([item],jellyfin)
  const all=open()
  t.after(all.stop)
  await all.call('jellyfin','login','https://unu.test','DJ','pw',true)
  all.sync([])
  assert.deepEqual(all.list(),[])
  assert.ok(files.get('jellyfin').token)
  all.sync([item])
  assert.ok((await all.call('jellyfin','restore')).connected)
  await all.erase('jellyfin')
  assert.equal(files.size,0)
})

test('interfața urmează conturile adăugate, eliminate și pașii conectării',async()=>{
  let items=[{id:'x',provider:'x',title:'X',orders:[]}], tell
  const api={list:async()=>items,onChange:run=>{tell=run},call:async(id,method)=>({connected:method==='restore',saved:true,error:''}),
    add:async()=>{items=[...items,{...items[0],id:'x.n2'}]}}
  const store=createConnections(api)
  await store.start()
  await store.add('x')
  assert.deepEqual(store.snapshot().map(({id,connected})=>[id,connected]),[['x',true],['x.n2',true]])
  items=[{...items[1],step:{message:'Alege',page:false}}]
  tell()
  await new Promise(done=>setTimeout(done,20))
  assert.deepEqual(store.snapshot().map(({id,step,connected})=>[id,step?.message,connected]),[['x.n2','Alege',true]])
})
