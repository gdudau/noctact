import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { DatabaseSync } from 'node:sqlite'
import { catalog } from '../apps/desktop/catalog.cjs'
import { createEar, need } from '../packages/history/ear.ts'
import { asList, marks, sets } from '../packages/history/plays.ts'

const minute = 60000, start = 1.8e12
const key = id=>'a'.repeat(64)+':audio:'+id

function setup(t) {
  const folder = mkdtempSync(join(tmpdir(),'dga25-'))
  const open = ()=>catalog(join(folder,'library.sqlite'))
  const db = open()
  t.after(()=>{
    db.close()
    rmSync(folder,{recursive:true,force:true})
  })
  const rows = db.insert(['a','b'].map(name=>({path:join(folder,name+'.mp3'),size:1,modified:1}))).map(row=>row.id)
  return {db,rows,open,folder}
}
function listener() {
  const heard = [], tick = createEar((track,at)=>heard.push([track.id,at]))
  let now = 0
  // Seconds of the same situation on both decks.
  const run = (seconds,...sides)=>{
    for (let i=0;i<seconds;i++) {
      now += 1000
      tick([0,1].map(i=>({audible:false,duration:200,...sides[i]})),now,start+now)
    }
  }
  return {heard,run,sleep:ms=>{now += ms}}
}

test('o piesă se pune o singură dată, după 30 de secunde auzite',()=>{
  const {heard,run} = listener(), track = {id:'1'}
  run(29,{track,audible:true})
  run(60,{track,audible:false})
  assert.equal(heard.length,0)
  run(5,{track,audible:true})
  run(200,{track,audible:true})
  assert.deepEqual(heard,[['1',start+1000]])
  // Loaded again, it is a new play.
  run(32,{track:{id:'1'},audible:true})
  assert.equal(heard.length,2)
})

test('încercările scurte, somnul calculatorului și piesele scurte',()=>{
  const {heard,run,sleep} = listener(), track = {id:'1'}
  run(20,{track,audible:true})
  run(1,{track:{id:'2'},audible:true})
  sleep(3600000)
  run(20,{track:{id:'3'},audible:true})
  assert.equal(heard.length,0)
  run(12,undefined,{track:{id:'4'},audible:true,duration:20})
  assert.deepEqual(heard.map(([id])=>id),['4'])
  assert.deepEqual([need(20),need(400),need(0)],[10,30,30])
})

test('redările apropiate formează un set, iar pauza lungă sau închiderea încep altul',t=>{
  const {db,rows:[a,b],open} = setup(t)
  const play = (id,at)=>db.played({key:id,name:'Piesa '+id,at},at)
  play(a,start)
  const log = play(b,start+60*minute)
  assert.equal(log.current,1)
  assert.deepEqual([...marks(log)],[[a,start],[b,start+60*minute]])
  assert.equal(db.history(start+400*minute).current,null)
  assert.equal(play(a,start+500*minute).current,2)
  assert.equal(db.editHistory('close').current,null)
  const next = play(b,start+501*minute)
  assert.deepEqual(sets(next.plays).map(({part,items})=>[part,items.map(item=>item.key)]),[[3,[b]],[2,[a]],[1,[a,b]]])
  const again = open()
  t.after(()=>again.close())
  assert.equal(again.history(start+502*minute).current,3)
  assert.equal(db.editHistory('delete',1).plays.length,2)
  assert.deepEqual(db.editHistory('delete'),{plays:[],current:null})
})

test('istoricul rămâne după eliminarea piesei și devine playlist cu ce mai există',t=>{
  const {db,rows:[a,b]} = setup(t)
  for (const id of [a,b,a]) db.played({key:id,name:id})
  db.played({key:key(1),source:'jellyfin',name:'De pe server',artist:'X',duration:200})
  db.remove([b])
  const {plays} = db.history(), [{items}] = sets(plays)
  assert.equal(plays.length,4)
  const list = asList(items,id=>db.snapshot().tracks.some(track=>track.id===id))
  assert.deepEqual(list.tracks,[a,key(1)])
  const [saved] = db.change({action:'create',name:'Set',...list})
  assert.deepEqual([saved.tracks,saved.guests[0].name],[[a,key(1)],'De pe server'])
})

test('explicația unei alegeri rămâne în istoric, iar o bibliotecă veche primește coloana',t=>{
  const {db,rows:[a,b],open,folder} = setup(t)
  db.played({key:a,name:'a',chosen:'{"bpm":126}'})
  db.played({key:b,name:'b',chosen:{bpm:1}})
  assert.deepEqual(db.history().plays.map(({chosen})=>chosen),[null,'{"bpm":126}'])
  const raw = new DatabaseSync(join(folder,'library.sqlite'))
  raw.exec('ALTER TABLE plays DROP COLUMN chosen')
  raw.close()
  const again = open()
  t.after(()=>again.close())
  assert.deepEqual(again.history().plays.map(({name,chosen})=>[name,chosen]),[['b',null],['a',null]])
})

test('datele greșite nu intră în istoric',t=>{
  const {db,rows:[a]} = setup(t)
  for (const play of [{key:'x',name:'a'},{key:a,source:'jellyfin',name:'a'},{key:key(1),name:'a'},{name:'a'}])
    assert.throws(()=>db.played(play),/Piesă/)
  const [{played,name}] = db.played({key:a,at:start+9e9},start).plays
  assert.deepEqual([played,name],[start,'Fără titlu'])
})
