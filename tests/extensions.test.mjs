import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync,writeFileSync,rmSync,existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { readExtension,parse } from '../packages/extension-host/manifest.cjs'
import { manager } from '../packages/extension-host/manager.cjs'
import { view } from '../packages/extension-host/grants.cjs'
import { run } from '../packages/extension-host/runner.cjs'
import { catalog } from '../apps/desktop/catalog.cjs'

const bundled = await readExtension(fileURLToPath(new URL('../extensions/set-check/',import.meta.url)))
const id = bundled.info.id
const decks = [{bpm:120,rate:1},{bpm:125,rate:1}]
const state = {decks}
const unexpected = ()=>{throw Error('Nu a fost cerut acces la bibliotecă')}

function setup(t,stats=unexpected) {
  const dir = mkdtempSync(join(tmpdir(),'dga07-'))
  const filename = join(dir,'extensions.sqlite')
  let host = manager(filename,[bundled],{stats})
  t.after(()=>{host.close();rmSync(dir,{recursive:true,force:true})})
  return {dir,host,restart(item=bundled){
    host.close()
    host = manager(filename,[item],{stats})
    return host
  }}
}

test('manifestul respinge permisiuni necunoscute, comenzi duplicate și căi arbitrare',()=>{
  const base = JSON.parse(bundled.manifest)
  for (const patch of [{main:'../index.js'},{apiVersion:3},{permissions:['decks:track']},{permissions:['network']},
    {commands:[base.commands[0],base.commands[0]]}]) {
    assert.throws(()=>parse(JSON.stringify({...base,...patch}),bundled.source))
  }
})

test('permisiunile transmit doar valorile declarate, fără nume sau fișiere',()=>{
  assert.deepEqual(view([],state,{stats:unexpected}),{})
  const data = view(['decks:read'],{decks:[{...decks[0],file:'x',track:{title:'T'}},decks[1]]},{stats:unexpected})
  assert.deepEqual(data,{decks})
})

test('extensie inactivă implicit, activare persistentă, schimbare de acces și dezactivare',async t=>{
  const {host,restart} = setup(t,()=>({}))
  await assert.rejects(host.execute(id,'tempo',state),/activată/)
  host.change(id,'enable')
  await assert.rejects(host.execute(id,'invalid',state),/nedeclarată/)
  assert.match((await host.execute(id,'tempo',state)).text,/-4.00%/)
  assert.equal(restart().list()[0].enabled,true)
  // An included tool keeps its approval after a new version, but not when it asks for more.
  assert.equal(restart(parse(bundled.manifest,bundled.source+'\n')).list()[0].enabled,true)
  const updated = restart(parse(bundled.manifest.replace('"library:stats"]','"library:stats"], "kind":"tool"').replace('"decks:read", ',''),bundled.source))
  assert.equal(updated.list()[0].enabled,false)
  updated.change(id,'enable')
  updated.change(id,'disable')
  await assert.rejects(updated.execute(id,'tempo',state),/activată/)
  assert.throws(()=>updated.change(id,'remove'))
})

test('rezumatul rulează în proces separat cu totaluri SQLite reale',async t=>{
  const db = catalog(':memory:')
  t.after(()=>db.close())
  const {host,dir} = setup(t,db.stats)
  const [track] = db.insert([{path:join(dir,'test.flac'),size:12,modified:1}])
  db.cue(track.id,1,1)
  db.change({action:'create',name:'Set'})
  host.change(id,'enable')
  assert.match((await host.execute(id,'library',state)).text,/Piese · 1.*Playlisturi · 1.*Hot Cue · 1/)
})

test('instalare locală, SDK fără permisiuni și dezinstalare fără ștergerea sursei',async t=>{
  const {dir,host,restart} = setup(t)
  const meta = {...JSON.parse(bundled.manifest),id:'demo.local',permissions:[]}
  writeFileSync(join(dir,'manifest.json'),JSON.stringify(meta))
  const path = join(dir,'index.js')
  writeFileSync(path,`function activate(sdk){
    sdk.register("tempo",()=>[sdk.library,sdk.decks,typeof process,typeof require].join("/"))
  }`)
  const list = await host.install(dir)
  assert.equal(list[1].enabled,false)
  await assert.rejects(host.install(dir),/deja/)
  host.change(meta.id,'enable')
  const second = restart()
  assert.equal((await second.execute(meta.id,'tempo',state)).text,'//undefined/undefined')
  assert.equal(second.change(meta.id,'remove').length,1)
  assert.ok(existsSync(path))
})

test('comandă blocată oprită și următoarea comandă poate porni',async()=>{
  const signal = new AbortController().signal
  await assert.rejects(run('function activate(){while(true){}}','test',{},signal),/limitele|depășit/)
  const code = 'function activate(sdk){sdk.register("test",()=>"OK")}'
  assert.equal(await run(code,'test',{},signal),'OK')
})

test('anularea termină procesul unei comenzi active',async()=>{
  const job = new AbortController()
  const pending = run('function activate(){while(true){}}','test',{},job.signal)
  job.abort()
  await assert.rejects(pending,/anulată/)
})

test('Beat Clock funcționează instalat doar cu acces la tempo',async t=>{
  const {host}=setup(t)
  const folder=fileURLToPath(new URL('../examples/beat-clock/',import.meta.url))
  const [,example]=await host.install(folder)
  host.change(example.id,'enable')
  const {text:result}=await host.execute(example.id,'duration',state)
  assert.match(result,/500 ms.*16.00 s/)
  assert.match(result,/480 ms.*15.36 s/)
})
