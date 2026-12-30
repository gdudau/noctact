import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { DatabaseSync as Native } from 'node:sqlite'
import { registerHooks } from 'node:module'
import { basename, dirname, extname, isAbsolute, normalize } from '../packages/android/path.ts'
import { code } from '../tools/android.mjs'

// Biblioteca se încarcă aici exact ca pe tabletă: cu SQLite și căile din packages/android.
const own = name=>({url:new URL('../packages/android/'+name,import.meta.url).href,format:'module-typescript',shortCircuit:true})
registerHooks({resolve(name,context,next) {
  if (context.parentURL?.endsWith('.cjs')) {
    if (name==='node:sqlite') return own('sqlite.ts')
    if (name==='node:path') return own('path.ts')
  }
  return next(name,context)
}})

// Partea nativă, imitată: primește text și răspunde cu text, ca Store.java. Nu cunoaște funcții proprii.
function device() {
  const db = new Native(':memory:')
  db.exec('PRAGMA foreign_keys=ON')
  globalThis.noctactHost = {sql(text,values,rows) {
    try {
      const work = db.prepare(text), given = JSON.parse(values)
      return JSON.stringify({value:rows ? work.all(...given) : work.run(...given)})
    } catch (error) {return JSON.stringify({error:error.message+' (code '+error.errcode+')'})}
  }}
}
async function library() {
  device()
  const {catalog} = await import('../apps/desktop/catalog.cjs')
  return catalog('noctact')
}
const song = (name,size=1)=>({path:'/storage/emulated/0/Music/Set/'+name+'.mp3',size,modified:5})

test('biblioteca de pe calculator rulează neschimbată peste SQLite din Android',async()=>{
  const db = await library()
  const [one,two] = db.insert([song('Unu'),song('Doi'),{path:'/x/imagine.png',size:1,modified:1}])
  assert.deepEqual([one.name,one.folder,one.indexed],['Unu','/storage/emulated/0/Music/Set',0])
  assert.ok(db.update(one,{title:'Titlu',artist:'A',album:null,duration:31.5,cover:1}))
  db.cue(one.id,2,1.25)
  db.grid(one.id,124,.1,.1)
  const [list] = db.change({action:'create',name:'Vineri',tracks:[two.id,one.id]})
  const {tracks,cues} = db.snapshot()
  assert.deepEqual(tracks.map(t=>[t.name,t.cover,t.bpm,t.duration]),[['Titlu',1,124,31.5],['Doi',0,null,null]])
  assert.deepEqual(cues,[{id:one.id,slot:2,position:1.25}])
  assert.deepEqual(list.tracks,[two.id,one.id])
  db.remove([two.id])
  assert.deepEqual(db.snapshot().lists[0].tracks,[one.id])
})

test('o piesă găsită din nou își păstrează datele, iar una schimbată este recitită',async()=>{
  const db = await library()
  const [row] = db.insert([song('Unu')])
  db.update(row,{title:'T',artist:null,album:null,duration:3,cover:null})
  assert.equal(db.insert([song('Unu')])[0].indexed,1)
  assert.equal(db.insert([song('Unu',2)])[0].indexed,0)
})

test('o eroare anulează toată modificarea și își păstrează codul',async()=>{
  const db = await library()
  const [row] = db.insert([song('Unu')])
  db.change({action:'create',name:'Vineri',tracks:[row.id]})
  assert.throws(()=>db.change({action:'create',name:'vineri',tracks:[]}))
  assert.throws(()=>db.insert([{path:'/a/b.mp3',size:null,modified:1}]),error=>error.errcode===1299)
  // A doua tranzacție pornește, deci prima s-a închis.
  assert.equal(db.insert([song('Doi')]).length,1)
})

test('căile se citesc la fel ca pe Linux',()=>{
  for (const name of ['/a/b.c/piesă.mp3','/a/fără','/a/.ascuns','/a/x.tar.gz','/unu']) {
    assert.deepEqual([basename(name),basename(name,extname(name)),dirname(name),extname(name)],
      [path.posix.basename(name),path.posix.basename(name,path.posix.extname(name)),path.posix.dirname(name),path.posix.extname(name)])
  }
  for (const name of ['/a//b/./c.mp3','/a/../b.mp3']) assert.equal(normalize(name),path.posix.normalize(name))
  assert.deepEqual([isAbsolute('/a'),isAbsolute('a')],[true,false])
})

test('înregistrarea ajunge în fișierul creat de Android, iar un disc plin este explicat',async()=>{
  const {createTape} = await import('../packages/android/tape.ts')
  let bytes = Buffer.alloc(0), name, full = false
  const done = JSON.stringify({value:true})
  globalThis.noctactHost = {
    room:()=>1e12,
    record:title=>(name = title,done),
    write(data,at) {
      if (full) return JSON.stringify({error:'write failed: ENOSPC (No space left on device)'})
      const part = Buffer.from(data,'base64'), next = Buffer.alloc(Math.max(bytes.length,at+part.length))
      bytes.copy(next)
      part.copy(next,at)
      bytes = next
      return done
    },
    seal:()=>done,end:()=>done
  }
  const tape = createTape(), pcm = {type:'wav',format:'pcm',bits:16,rate:0}
  const {name:told} = await tape.start(48000,pcm)
  assert.match(told,/^NOCTACT .+\.wav$/)
  assert.equal(told,name)
  tape.write(new Float32Array(96000).fill(.5).buffer)
  assert.deepEqual(await tape.stop(),{name,seconds:1,problem:undefined})
  assert.deepEqual([bytes.length,bytes.readUInt32LE(40),bytes.readInt16LE(44)],[192044,192000,16384])
  await tape.start(48000,pcm)
  const ended = new Promise(tell=>tape.onEnd(tell))
  full = true
  tape.write(new Float32Array(960).buffer)
  assert.match((await ended).problem,/\S/)
})

test('fiecare versiune nouă are un număr mai mare pentru Android',()=>{
  assert.deepEqual(['0.42.0','0.42.1','0.43.0','1.0.0'].map(code),[4200,4201,4300,10000])
})
