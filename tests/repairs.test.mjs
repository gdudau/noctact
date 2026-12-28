import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, existsSync, utimesSync } from 'node:fs'
import { open } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { DatabaseSync } from 'node:sqlite'
import { returns, watchCrash } from '../apps/desktop/recover.cjs'
import { createIndexing } from '../apps/desktop/indexing.cjs'
import { analyze } from '../apps/desktop/analyze.cjs'
import { ffmpeg } from '../apps/desktop/ffmpeg.cjs'
import { blobs } from '../apps/desktop/blobs.cjs'
import { refind } from '../apps/desktop/refind.cjs'
import { catalog } from '../apps/desktop/catalog.cjs'
import { openLibrary, saveBackup, backupPath, olderPath, beforePath } from '../apps/desktop/recovery.cjs'
import { manager } from '../packages/extension-host/manager.cjs'
import { ending } from '../packages/ui/ending.ts'
import { percent } from '../packages/audio/range.ts'
import { releaseButton } from '../packages/keyboard/usePointerFocus.ts'
import { target } from '../packages/midi/targets.ts'

function place(t) {
  const folder = mkdtempSync(join(tmpdir(),'dga38-'))
  t.after(()=>rmSync(folder,{recursive:true,force:true}))
  return folder
}

test('pagina se poate reîncărca, dar nu poate pleca în altă parte',()=>{
  assert.ok(returns('file:///a/index.html','file:///a/index.html#x'))
  assert.ok(!returns('file:///a/index.html','file:///a/altul.html'))
  assert.ok(!returns('','https://exemplu.ro/'))
})

test('interfața căzută revine singură o dată, apoi întreabă',async()=>{
  let now = 0, reloads = 0, asked = 0, answer = true
  const crashed = watchCrash({now:()=>now,reload:()=>{reloads++},ask:async()=>{asked++;return answer}})
  await crashed('clean-exit')
  assert.equal(reloads,0)
  await crashed('crashed')
  assert.deepEqual([reloads,asked],[1,0])
  now = 5000
  await crashed('crashed')
  assert.deepEqual([reloads,asked],[2,1])
  answer = false
  await crashed('oom')
  assert.deepEqual([reloads,asked],[2,2])
  now = 1e6
  await crashed('crashed')
  assert.deepEqual([reloads,asked],[3,2])
})

test('un rating pus în timpul indexării rămâne, iar o piesă eliminată nu revine',async t=>{
  const db = catalog(join(place(t),'a.sqlite'))
  t.after(()=>db.close())
  const rows = db.insert(['a','b','c'].map(name=>({path:'/m/'+name+'.mp3',size:1,modified:1})))
  const sent = []
  const index = createIndexing({db,signal:new AbortController().signal,send:data=>sent.push(data),async probe(path) {
    if (path.endsWith('a.mp3')) {
      db.rate([rows[0].id],5)
      db.remove([rows[1].id])
    }
    return {title:path,artist:null,album:null,duration:1,cover:null}
  }})
  await index(rows)
  const seen = sent.flatMap(({rows})=>rows)
  assert.deepEqual(seen.map(({id,rating})=>[id,rating]),[[rows[0].id,5],[rows[2].id,null]])
  assert.equal(sent.at(-1).remaining,0)
})

test('eliminarea folosește un index, iar biblioteca veche este copiată înainte de schimbare',async t=>{
  const file = join(place(t),'deckforge.sqlite')
  const old = catalog(file)
  old.insert([{path:'/m/a.mp3',size:1,modified:1}])
  old.close()
  assert.ok(!existsSync(beforePath(file)))
  const raw = new DatabaseSync(file)
  const plan = raw.prepare('EXPLAIN QUERY PLAN DELETE FROM members WHERE track=1').all().map(({detail})=>detail).join()
  assert.match(plan,/INDEX memberTracks/)
  raw.exec('PRAGMA user_version=0')
  raw.close()
  const db = openLibrary(file,()=>assert.fail('Dialog neașteptat'))
  const copy = new DatabaseSync(beforePath(file),{readOnly:true})
  assert.equal(copy.prepare('SELECT count(*) n FROM tracks').get().n,1)
  copy.close()
  assert.equal(await saveBackup(db,file),true)
  assert.ok(!existsSync(olderPath(file)))
  utimesSync(backupPath(file),1,1)
  assert.equal(await saveBackup(db,file),true)
  assert.ok(existsSync(olderPath(file)))
  db.close()
  // Both the library and its newest copy are damaged.
  for (const path of [file,backupPath(file)]) writeFileSync(path,Buffer.alloc(9000,'nu este sqlite'))
  const restored = openLibrary(file,saved=>saved ? 'restore' : 'quit')
  assert.equal(restored.stats().tracks,1)
  restored.close()
})

test('un M4A cu indexul la sfârșit primește formă de undă',async t=>{
  const file = join(place(t),'a.m4a')
  execFileSync(ffmpeg,['-v','error','-f','lavfi','-i','sine=440:duration=8','-c:a','aac',file])
  const {peaks} = await analyze(file,8,new AbortController().signal)
  assert.ok(peaks.length===960 && Math.max(...peaks)>5)
})

test('o extensie deteriorată nu le oprește pe celelalte și se poate elimina',t=>{
  const file = join(place(t),'ext.sqlite')
  manager(file,[],{}).close()
  const db = new DatabaseSync(file)
  db.prepare('INSERT INTO installed VALUES(?,?,?)').run('eu.stricata','{"name":"Stricata"}','x')
  db.close()
  const host = manager(file,[],{})
  t.after(()=>host.close())
  const [item] = host.list()
  assert.deepEqual([item.name,item.broken,item.enabled],['Stricata',true,false])
  assert.throws(()=>host.change('eu.stricata','enable'))
  assert.deepEqual(host.change('eu.stricata','remove'),[])
})

test('un WAV plin cu zerouri se citește repede, iar căutarea în dosare adânci merge',async t=>{
  const folder = place(t), path = join(folder,'zero.wav')
  const data = Buffer.alloc(8*1024*1024)
  data.write('RIFF')
  data.write('WAVE',8)
  writeFileSync(path,data)
  const file = await open(path)
  const start = performance.now()
  assert.equal((await blobs(file,['x'])).size,0)
  assert.ok(performance.now()-start<500)
  await file.close()
  mkdirSync(join(folder,'x/y'),{recursive:true})
  writeFileSync(join(folder,'x/y/Piesa.mp3'),'abc')
  const wanted = {path:'/alt/y/Piesa.mp3',size:3}
  const {found,within} = await refind([wanted],[])
  await within(folder)
  assert.equal(found.get(wanted).path,join(folder,'x/y/Piesa.mp3'))
})

test('sfârșitul se anunță după timpul real rămas, iar tempoul zero nu are minus',()=>{
  assert.equal(ending(100,140,1),undefined)
  assert.equal(ending(100,130,1),'soon')
  assert.equal(ending(100,130,.8),undefined)
  assert.equal(ending(121,130,1),'last')
  assert.equal(ending(0,0,1),undefined)
  assert.deepEqual([percent(.99999,1),percent(.99999,2),percent(.94,1),percent(1.06,1)],['0.0%','0.00%','-6.0%','6.0%'])
})

test('butonul apăsat cu mouse-ul eliberează focusul, cel apăsat din taste îl păstrează',t=>{
  const original = globalThis.HTMLElement
  t.after(()=>{globalThis.HTMLElement = original})
  globalThis.HTMLElement = class {
    constructor(inside) {this.inside = inside}
    closest(selector) {return selector==='button' ? this : this.inside ? {} : null}
    blur() {this.blurred = true}
  }
  const [plain,keyed,menu,other] = [false,false,true,false].map(inside=>new HTMLElement(inside))
  releaseButton({target:plain,detail:1},plain)
  releaseButton({target:keyed,detail:0},keyed)
  releaseButton({target:menu,detail:1},menu)
  releaseButton({target:other,detail:1},menu)
  assert.deepEqual([plain,keyed,menu,other].map(item=>!!item.blurred),[true,false,false,false])
})

test('Shift se ține apăsat și pe un controler, iar comenzile noi se pot lega',()=>{
  assert.equal(target('Ashift0').kind,'hold')
  assert.equal(target('Aunload').kind,'trigger')
  assert.equal(target('Bback').kind,'trigger')
})
