import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, renameSync, rmSync, statSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { catalog } from '../apps/desktop/catalog.cjs'
import { locate, missing, roots } from '../apps/desktop/locate.cjs'
import { pinStreams } from '../apps/desktop/routing.cjs'

function setup(t) {
  const folder = mkdtempSync(join(tmpdir(),'dga15-'))
  mkdirSync(join(folder,'vechi/House'),{recursive:true})
  const db = catalog(join(folder,'library.sqlite'))
  t.after(()=>{
    db.close()
    rmSync(folder,{recursive:true,force:true})
  })
  const add = (name,text)=>{
    const path = join(folder,'vechi/House',name)
    writeFileSync(path,text)
    return db.insert([{path,size:statSync(path).size,modified:1}])[0]
  }
  return {folder,db,add}
}

test('eliminarea șterge reperele și locul în playlist, dar păstrează fișierul',t=>{
  const {folder,db,add} = setup(t)
  const a = add('a.mp3','aaaa'), b = add('b.mp3','bb')
  db.cue(a.id,0,3)
  const [{id}] = db.change({action:'create',name:'Set'})
  db.change({action:'add',id,track:a.id})
  db.change({action:'add',id,track:b.id})
  db.remove([a.id])
  const data = db.snapshot()
  assert.deepEqual(data.tracks.map(x=>x.id),[b.id])
  assert.deepEqual(data.lists[0].tracks,[b.id])
  assert.equal(data.cues.length,0)
  assert.ok(existsSync(join(folder,'vechi/House/a.mp3')))
  assert.notEqual(add('a.mp3','aaaa').id,a.id)
})

test('un fișier localizat le regăsește și pe cele mutate împreună cu el',async t=>{
  const {folder,db,add} = setup(t)
  const [a,b,c] = [add('a.mp3','aaaa'),add('b.mp3','bb'),add('c.mp3','ccc')]
  db.cue(b.id,2,9)
  db.update(b,{title:'Titlu B',artist:null,album:null,duration:5,cover:null})
  assert.deepEqual(await missing(db),[])
  renameSync(join(folder,'vechi'),join(folder,'nou'))
  // Same place, other content: it must stay missing.
  writeFileSync(join(folder,'nou/House/c.mp3'),'altceva')
  assert.equal((await missing(db)).length,3)
  const rows = await locate(db,a.id,join(folder,'nou/House/a.mp3'))
  assert.deepEqual(rows.map(row=>row.id).sort(),[a.id,b.id].sort())
  assert.deepEqual((await missing(db)).map(x=>x.id),[c.id])
  const saved = db.snapshot()
  assert.equal(saved.tracks.find(x=>x.id===b.id).name,'Titlu B')
  assert.equal(saved.cues[0].position,9)
  await assert.rejects(locate(db,c.id,join(folder,'nou/House/a.mp3')),{code:'DUPLICATE'})
  writeFileSync(join(folder,'nou/note.txt'),'x')
  await assert.rejects(locate(db,c.id,join(folder,'nou/note.txt')),{code:'INVALID'})
  const [other] = await locate(db,c.id,join(folder,'nou/House/c.mp3'))
  assert.equal(other.indexed,0)
})

test('rădăcinile diferite dintre două căi',()=>{
  assert.deepEqual(roots('/a/Music/House/x.flac','/b/House/x.flac'),['/a/Music','/b'])
  assert.deepEqual(roots('/media/u/X/f.mp3','/run/media/u/X/f.mp3'),['','/run'])
})

test('fluxurile audio refuză mutarea de către alte programe, numai pe Linux',()=>{
  const env = {PULSE_PROP:'media.role=music'}
  pinStreams(env,'linux')
  pinStreams(env,'linux')
  assert.equal(env.PULSE_PROP,'media.role=music node.dont-move=true')
  const other = {}
  pinStreams(other,'win32')
  assert.deepEqual(other,{})
})
