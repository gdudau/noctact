import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { manager } from '../packages/extension-host/manager.cjs'
import { view } from '../packages/extension-host/grants.cjs'
import { parse, readExtension } from '../packages/extension-host/manifest.cjs'
import { resident } from '../packages/extension-host/resident.cjs'
import { changes } from '../packages/extension-client/changes.ts'
import { catalog } from '../apps/desktop/catalog.cjs'

const deck = (patch={})=>({bpm:124,rate:1,playing:false,position:0,duration:200,id:undefined,track:null,...patch})
const song = (title,patch)=>deck({id:title,track:{title,artist:'DJ',album:null,key:'8A',path:'/secret'},...patch})
const mixer = {crossfader:0,volumes:[80,80],master:75}
const stage = (a=deck(),b=deck())=>({decks:[a,b],mixer})
const manifest = patch=>JSON.stringify({apiVersion:2,id:'demo.test',name:'Test',description:'Test',version:'1.0.0',
  main:'index.js',permissions:['decks:track'],events:['deck.play'],commands:[{id:'get',title:'Get'}],...patch})
const own = name=>readExtension(fileURLToPath(new URL('../extensions/'+name+'/',import.meta.url)))
async function until(check) {
  for (let i=0;i<100;i++) {
    const value = check()
    if (value) return value
    await new Promise(done=>setTimeout(done,20))
  }
  throw Error('Starea așteptată nu a apărut')
}
function setup(t,items,sources={stats:()=>({}),tracks:()=>[]}) {
  const folder = mkdtempSync(join(tmpdir(),'dga16-'))
  const file = join(folder,'e.sqlite')
  let host = manager(file,items,sources)
  t.after(()=>{host.close();rmSync(folder,{recursive:true,force:true})})
  return {get host() {return host},restart() {
    host.close()
    host = manager(file,items,sources)
    host.resume()
  }}
}
const counter = `function activate(sdk){
  let n=0
  sdk.on('deck.play',(deck,context)=>sdk.show(++n+JSON.stringify([deck,context])))
  sdk.register('get',()=>String(n))
}`

test('manifestul SDK 2 leagă evenimentele de permisiuni',()=>{
  assert.deepEqual(parse(manifest(),'x').info.events,['deck.play'])
  assert.throws(()=>parse(manifest({permissions:[]}),'x'),/decks:track/)
  for (const events of [['constructor'],['deck.play','deck.play'],'deck.play',[5]])
    assert.throws(()=>parse(manifest({events}),'x'),/Evenimente/)
  assert.throws(()=>parse(manifest({permissions:['network','decks:track']}),'x'),/Permisiuni/)
  assert.throws(()=>parse(manifest({events:[],commands:[]}),'x'),/Comenzi/)
})

test('fiecare permisiune deschide doar câmpurile ei',()=>{
  const state = stage(song('Unu',{bpm:'x',position:-4}))
  const heard = view(['decks:track'],state)
  assert.deepEqual(heard.decks[0],{playing:false,position:0,duration:200,track:{title:'Unu',artist:'DJ',album:null,key:'8A'}})
  assert.deepEqual(view(['decks:read'],state).decks[0],{bpm:null,rate:1})
  assert.deepEqual(Object.keys(view(['mixer:read'],state)),['mixer'])
  assert.deepEqual(view(['library:read'],state),{})
  assert.equal(view(['library:read'],state,{tracks:()=>[1]}).tracks.length,1)
})

test('schimbările de pe deck-uri devin evenimente în ordinea firească',()=>{
  const names = (a,b)=>changes(a,b).map(({name,side})=>name+(side??''))
  assert.deepEqual(names(undefined,stage()),['mixer.change'])
  const one = stage(song('Unu')), playing = stage(song('Unu',{playing:true}))
  assert.deepEqual(names(stage(),one),['deck.load0'])
  assert.deepEqual(names(one,playing),['deck.play0'])
  assert.deepEqual(names(playing,playing),[])
  assert.deepEqual(names(playing,stage(song('Doi',{playing:true}))),['deck.pause0','deck.load0','deck.play0'])
  assert.deepEqual(names(playing,stage()),['deck.pause0'])
  assert.deepEqual(names(one,stage(song('Unu',{rate:1.02,bpm:126}))),['deck.tempo0'])
  assert.deepEqual(names(one,{...one,mixer:{...mixer,crossfader:.5}}),['mixer.change'])
})

test('extensia cu evenimente păstrează starea, primește doar ce a cerut și revine la repornire',async t=>{
  const box = setup(t,[parse(manifest(),counter)])
  const {host} = box
  host.emit('deck.play',0,stage())
  host.change('demo.test','enable')
  const state = stage(song('Unu',{playing:true}))
  host.emit('deck.load',0,state)
  host.emit('mixer.change',undefined,state)
  host.emit('deck.play',0,state)
  host.emit('deck.play',1,state)
  host.emit('deck.play',7,state)
  const {text:shown} = await until(()=>host.list()[0].shown?.text.startsWith('2') && host.list()[0].shown)
  assert.ok(shown.includes('"deck":"B"') && shown.includes('Unu'))
  assert.ok(!shown.includes('secret') && !shown.includes('bpm') && !shown.includes('mixer'))
  assert.equal((await host.execute('demo.test','get',state)).text,'2')
  box.restart()
  assert.equal(box.host.list()[0].running,true)
  assert.equal((await box.host.execute('demo.test','get',state)).text,'0')
  const [stopped] = box.host.change('demo.test','disable')
  assert.deepEqual([stopped.running,stopped.enabled,stopped.problem],[false,false,''])
})

test('o extensie blocată sau cu erori repetate se oprește și poate fi repornită',async t=>{
  const code = `function activate(sdk){
    sdk.on('deck.play',()=>{throw Error()})
    sdk.register('get',()=>'viu')
  }`
  const {host} = setup(t,[parse(manifest(),code)])
  host.change('demo.test','enable')
  for (let i=0;i<3;i++) host.emit('deck.play',0,stage(song('Unu')))
  const item = await until(()=>host.list()[0].problem && host.list()[0])
  assert.match(item.problem,/erori repetate/)
  assert.equal(item.enabled,true)
  await assert.rejects(host.execute('demo.test','get',stage()),/Repornește/)
  assert.equal(host.change('demo.test','restart')[0].running,true)
  assert.equal((await host.execute('demo.test','get',stage())).text,'viu')
})

test('procesul permanent nu oferă acces la Node și nu poate bloca gazda',async()=>{
  let reason
  const process = resident(`function activate(sdk){
    sdk.register('see',()=>[typeof process,typeof require,typeof fetch,typeof setTimeout].join())
    sdk.register('hang',()=>{while(true){}})
    sdk.register('late',()=>{Promise.resolve().then(()=>{while(true){}});return 'x'})
    sdk.register('big',()=>'x'.repeat(5000))
    sdk.register('code',()=>String((()=>{}).constructor('return 1')()))
  }`,{stopped:text=>{reason=text}})
  assert.equal(await process.command('see',{}),'undefined,undefined,undefined,undefined')
  for (const name of ['hang','late','big','code','lipsă']) await assert.rejects(process.command(name,{}),/eșuat/)
  assert.match(await process.command('see',{}),/undefined/)
  process.stop()
  assert.match(reason,/oprită/)
  await assert.rejects(process.command('see',{}))
})

test('cel mult trei extensii rulează în fundal',t=>{
  const items = ['a','b','c','d'].map(name=>parse(manifest({id:'demo.'+name}),counter))
  const {host} = setup(t,items)
  for (const name of ['a','b','c']) host.change('demo.'+name,'enable')
  assert.throws(()=>host.change('demo.d','enable'),/Cel mult 3/)
  assert.equal(host.list()[3].enabled,false)
  host.change('demo.a','disable')
  assert.equal(host.change('demo.d','enable')[3].running,true)
})

test('Potriviri ordonează după tonalitate și tempo, inclusiv la dublu',async t=>{
  const db = catalog(':memory:')
  t.after(()=>db.close())
  const rows = [['Pe deck',124,'8A'],['Aceeași',125,'Am'],['Vecină',123,'Em'],['Dublu',62,'C'],
    ['Alt ton',124,'2A'],['Fără ton',124,null],['Departe',140,'8A']]
  const added = db.insert(rows.map(([name])=>({path:'/m/'+name+'.mp3',size:1,modified:1})))
  added.forEach((row,i)=>db.update(row,{title:rows[i][0],artist:'DJ',album:'',duration:200,cover:null,bpm:rows[i][1],musicalKey:rows[i][2]}))
  const {host} = setup(t,[await own('match')],db)
  host.change('dga.match','enable')
  assert.equal(host.list()[0].running,false)
  const state = stage(song('Pe deck'))
  const ask = async (side='a')=>host.execute('dga.match',side,state)
  const names = ({items})=>items.map(item=>item.text.replace('DJ – ',''))
  const all = await ask()
  assert.match(all.text,/124\.0 BPM · 8A/)
  assert.deepEqual(names(all),['Dublu','Aceeași','Vecină','Fără ton'])
  assert.deepEqual(all.items.map(item=>item.track),[3,1,2,5].map(i=>added[i].id))
  assert.match((await ask('b')).text,/Încarcă o piesă/)
  host.configure('dga.match','unknown',false)
  assert.deepEqual(names(await ask()),['Dublu','Aceeași','Vecină'])
  host.configure('dga.match','reach',12)
  host.configure('dga.match','count',5)
  assert.deepEqual(names(await ask()),['Dublu','Aceeași','Vecină','Departe'])
})

test('Jurnalul de set notează doar piesele redate destul',async t=>{
  // Every look at the clock adds four seconds, instead of waiting for real.
  const {manifest:meta,source} = await own('set-log')
  const {host} = setup(t,[parse(meta,'let skip=0;const real=Date.now;Date.now=()=>real()+(skip+=4000);\n'+source)])
  host.change('dga.set-log','enable')
  const one = song('Unu',{playing:true}), two = song('Doi',{playing:true})
  host.emit('deck.load',0,stage(one))
  host.emit('deck.play',0,stage(one))
  host.emit('deck.pause',0,stage(one))
  const read = async state=>{
    assert.equal(await host.execute('dga.set-log','list',state),null)
    return host.list()[0].shown
  }
  assert.match((await read(stage(one))).text,/Nicio piesă/)
  for (let i=0;i<4;i++) {
    host.emit('deck.play',0,stage(one))
    host.emit('deck.pause',0,stage(one))
  }
  host.emit('deck.load',1,stage(one,two))
  const {items,actions} = await read(stage(one,two))
  assert.deepEqual(items.map(item=>item.text),['1. DJ – Unu'])
  assert.match(items[0].detail,/^\d\d:\d\d$/)
  assert.match(actions[0].save.name,/^Set \d{4}-\d\d-\d\d\.txt$/)
  assert.match(actions[1].save.text,/^\ufeffNr,Data,Ora,Piesa\r\n1,[\d-]+,\d\d:\d\d,"DJ – Unu"\r\n$/)
  await host.execute('dga.set-log','clear',stage())
  assert.deepEqual(host.list()[0].shown.actions,[])
})
