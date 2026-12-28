import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { openLibrary, saveBackup } from '../apps/desktop/recovery.cjs'
import { changes, collect, refill } from '../packages/session/keepsake.ts'
import { createErased } from '../packages/sources/erased.ts'

function storage(data) {
  const map = new Map(Object.entries(data))
  return {get length() {return map.size},key:i=>[...map.keys()][i],getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)}
}
const note = 'deckforge.notes.v1.track:1', keys = 'deckforge.keyboard.v3'

test('notele și profilurile intră în copia de siguranță și revin din ea',async t=>{
  const folder = mkdtempSync(join(tmpdir(),'pastrate-'))
  t.after(()=>rmSync(folder,{recursive:true,force:true}))
  const file = join(folder,'deckforge.sqlite')
  const db = openLibrary(file,()=>assert.fail())
  db.insert([{path:'/muzica/a.mp3',size:1,modified:1}])
  const page = storage({[note]:'bună la final',[keys]:'{"0":{}}','deckforge.session.v1':'{}'})
  db.keep(changes(db.kept(),collect(page)))
  db.keep({altceva:'x','deckforge.notes.v1.track:2':'ștearsă'})
  db.keep({'deckforge.notes.v1.track:2':null})
  assert.deepEqual(db.kept(),{[note]:'bună la final',[keys]:'{"0":{}}'})
  await saveBackup(db,file)
  db.close()
  writeFileSync(file,Buffer.alloc(9000,'x'))
  const restored = openLibrary(file,()=>'restore')
  const empty = storage({[keys]:'mai nou'})
  assert.equal(refill(empty,restored.kept()),1)
  assert.deepEqual(collect(empty),{[keys]:'mai nou',[note]:'bună la final'})
  assert.equal(refill(empty,restored.kept()),0)
  assert.deepEqual(changes({a:'1',b:'2',c:'3'},{b:'2',c:'4',d:'5'}),{a:null,c:'4',d:'5'})
  restored.close()
})

test('reperele șterse revin în ordine inversă, fără să înlocuiască unul nou',()=>{
  const put = []
  const erased = createErased(({track,slot,time})=>put.push([track.id,slot,time]))
  const item = (id,slot,time)=>({track:{id},slot,time})
  assert.equal(erased.undo(),false)
  erased.add(item('1',0,5))
  erased.add(item('1',3,9))
  erased.add(item('2',3,7))
  erased.forget('1',3)
  assert.equal(erased.last().time,7)
  while (erased.undo());
  assert.deepEqual(put,[['2',3,7],['1',0,5]])
})
