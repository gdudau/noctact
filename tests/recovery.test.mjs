import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { DatabaseSync } from 'node:sqlite'
import { openLibrary, saveBackup, backupPath } from '../apps/desktop/recovery.cjs'

function setup(t) {
  const folder = mkdtempSync(join(tmpdir(),'dga12-'))
  t.after(()=>rmSync(folder,{recursive:true,force:true}))
  return {folder,file:join(folder,'deckforge.sqlite')}
}
const never = ()=>assert.fail('Dialog neașteptat')
const garbage = Buffer.alloc(9000,'nu este sqlite')

async function seeded(file) {
  const db = openLibrary(file,never)
  db.insert([{path:'/muzica/a.mp3',size:1,modified:1}])
  assert.equal(await saveBackup(db,file),true)
  db.close()
}

test('restaurează copia și păstrează fișierul deteriorat',async t=>{
  const {folder,file} = setup(t)
  await seeded(file)
  writeFileSync(file,garbage)
  const db = openLibrary(file,saved=>{
    assert.ok(saved instanceof Date)
    return 'restore'
  })
  assert.equal(db.snapshot().tracks.length,1)
  db.close()
  const kept = readdirSync(folder).find(name=>name.includes('.defect-'))
  assert.deepEqual(readFileSync(join(folder,kept)),garbage)
})

test('biblioteca nouă păstrează copia veche, iar închiderea nu schimbă nimic',async t=>{
  const {folder,file} = setup(t)
  await seeded(file)
  writeFileSync(file,garbage)
  assert.equal(openLibrary(file,()=>'quit'),undefined)
  assert.deepEqual(readFileSync(file),garbage)
  const db = openLibrary(file,()=>'new')
  assert.equal(db.snapshot().tracks.length,0)
  db.close()
  assert.ok(!existsSync(backupPath(file)))
  assert.ok(readdirSync(folder).some(name=>name.includes('.vechi-')))
})

test('o copie deteriorată nu este oferită a doua oară',t=>{
  const {file} = setup(t)
  writeFileSync(file,garbage)
  writeFileSync(backupPath(file),garbage)
  const offers = []
  openLibrary(file,saved=>{
    offers.push(!!saved)
    return saved ? 'restore' : 'quit'
  })
  assert.deepEqual(offers,[true,false])
})

test('o bază blocată nu este tratată ca deteriorată',t=>{
  const {file} = setup(t)
  const other = new DatabaseSync(file)
  t.after(()=>other.close())
  other.exec('BEGIN EXCLUSIVE; CREATE TABLE x(y);')
  assert.throws(()=>openLibrary(file,never),/locked/)
})

test('copia se face cel mult o dată pe zi și niciodată pentru o bibliotecă goală',async t=>{
  const {file} = setup(t)
  const db = openLibrary(file,never)
  t.after(()=>db.close())
  assert.equal(await saveBackup(db,file),false)
  db.insert([{path:'/muzica/a.mp3',size:1,modified:1}])
  assert.equal(await saveBackup(db,file),true)
  assert.equal(await saveBackup(db,file),false)
  utimesSync(backupPath(file),new Date(0),new Date(0))
  assert.equal(await saveBackup(db,file),true)
})
