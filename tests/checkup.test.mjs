import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInspector } from '../packages/audio/flaws.mjs'
import { alike, distance, print } from '../packages/audio/print.mjs'
import { clues, doubles } from '../packages/library/doubles.mjs'
import { catalog } from '../apps/desktop/catalog.cjs'
import { inspect } from '../apps/desktop/inspect.cjs'

const rate = 44100
// Music made of notes that change, always the same for the same seed.
function music(seconds,seed,level=9000,slow=rate) {
  const out = new Int16Array(seconds*slow)
  let state = seed, notes = [300,500,900]
  const random = ()=>(state = (state*16807)%2147483647)/2147483647
  for (let i=0;i<out.length;i++) {
    if (i%Math.round(slow/4)===0) notes = notes.map(()=>300+random()*1600)
    out[i] = level/3*notes.reduce((sum,note)=>sum+Math.sin(2*Math.PI*note*i/slow),0)+(random()-.5)*400
  }
  return out
}
function hear(samples,{channels=1,chunk=8192,duration=samples.length/channels/rate}={}) {
  const inspector = createInspector(rate,channels,duration)
  for (let i=0;i<samples.length;i+=chunk) inspector.feed(samples.subarray(i,i+chunk))
  return inspector.result()
}

test('liniștea este măsurată la început, la mijloc și la sfârșit',()=>{
  const samples = music(40,7)
  samples.fill(0,0,6*rate)
  samples.fill(20,20*rate,27*rate)
  samples.fill(0,32*rate)
  const {start,middle,middleAt,end,seconds} = hear(samples)
  assert.deepEqual([start,middle,middleAt,end,seconds],[6,7,20,8,40])
  assert.deepEqual([hear(new Int16Array(10*rate)).start,hear(new Int16Array(10*rate)).end],[10,0])
})

test('vârfurile retezate se numără, iar un vârf curat sau un sunet încet nu',()=>{
  const clean = music(20,3,20000)
  assert.equal(hear(clean).clipped,0)
  const cut = clean.map(value=>Math.max(-9000,Math.min(9000,value))*3)
  assert.ok(hear(cut).clipped>1000)
  assert.equal(hear(cut.map(value=>value/10)).clipped,0)
  // The answer does not depend on how the sound arrives.
  const both = new Int16Array(cut.length*2)
  cut.forEach((value,i)=>{both[i*2] = value})
  assert.equal(hear(both,{channels:2,chunk:1000}).clipped,hear(cut).clipped)
})

test('amprenta recunoaște aceeași piesă decalată, la alt volum, și desparte piesele diferite',()=>{
  const slow = 5512
  const one = Float32Array.from(music(42,11,9000,slow)), other = Float32Array.from(music(42,12,9000,slow))
  const late = one.subarray(Math.round(1.23*slow)).map(value=>value*.4)
  assert.ok(distance(print(one,slow),print(late,slow))<alike)
  assert.ok(distance(print(one,slow),print(other,slow))>.42)
  assert.equal(distance(print(one,slow),new Uint32Array(0)),1)
})

test('duplicatele cer titlu apropiat, durată apropiată și același sunet',()=>{
  assert.deepEqual(clues('01. Stardust - Music Sounds Better (Radio Edit)'),['stardust','music sounds better'])
  const a = print(Float32Array.from(music(42,1,9000,5512)),5512), b = print(Float32Array.from(music(42,2,9000,5512)),5512)
  const sounds = {1:a,2:a,3:b,4:a,5:a,6:a}
  const row = (id,name,seconds)=>({id,names:[name],seconds})
  const asked = []
  const groups = doubles([row('1','Música',200),row('2','03 - X - Musica (Remaster)',201),row('3','Musica',200),
    row('4','Musica',230),row('5','Altceva',200),row('6','MUSICA',202)],id=>{asked.push(id);return sounds[id]})
  assert.deepEqual(groups,[['1','2','6']])
  assert.ok(!asked.includes('4') && !asked.includes('5'))
})

test('rezultatele se păstrează, iar un fișier schimbat sau eliminat iese din raport',()=>{
  const db = catalog(':memory:')
  const rows = db.insert([1,2,3].map(i=>({path:`/m/${i}.${i===3 ? 'mp3' : 'flac'}`,size:8000000,modified:1})))
  assert.deepEqual(db.unchecked(),[])
  for (const row of rows) db.update(row,{title:'Aceeași',artist:null,album:null,duration:200,cover:null})
  const same = print(Float32Array.from(music(42,5,9000,5512)),5512)
  const facts = {seconds:200,clipped:2,start:0,middle:0,middleAt:0,end:0,cut:16000,drop:40,print:same}
  assert.deepEqual(db.unchecked(),rows.map(({id})=>id))
  db.checked(rows[0],{...facts,clipped:300,end:9.7})
  db.checked(rows[1],{broken:true})
  db.checked(rows[2],facts)
  assert.equal(db.checked({...rows[0],size:1},facts),undefined)
  const {doubles:[group],...found} = db.findings()
  assert.deepEqual(found,{checked:3,left:0,broken:[{id:rows[1].id}],clipped:[{id:rows[0].id,often:300}],
    silent:[{id:rows[0].id,place:'end',seconds:9.7,at:0}],cut:[{id:rows[0].id,cut:16000}]})
  assert.deepEqual(group.map(({id,format,rate,pressed})=>[id,format,rate,pressed]),[[rows[2].id,'mp3',320,false],[rows[0].id,'flac',320,true]])
  db.insert([{path:'/m/1.flac',size:9000000,modified:2}])
  db.remove([rows[1].id])
  assert.deepEqual([db.findings().checked,db.findings().doubles],[1,[]])
  db.close()
})

test('un fișier real: MP3-ul salvat ca FLAC este văzut, originalul nu, iar cel stricat este raportat',async()=>{
  const folder = mkdtempSync(join(tmpdir(),'noctact-checkup-'))
  try {
    const file = name=>join(folder,name), make = (...args)=>execFileSync('ffmpeg',['-v','error','-y',...args])
    make('-f','lavfi','-i','anoisesrc=d=45:c=pink:a=0.3:r=44100:seed=4','-ac','2',file('a.flac'))
    make('-i',file('a.flac'),'-b:a','128k',file('a.mp3'))
    make('-i',file('a.mp3'),file('b.flac'))
    writeFileSync(file('c.mp3'),'nimic')
    assert.ok(statSync(file('b.flac')).size)
    const [a,mp3,b,broken] = await Promise.all(['a.flac','a.mp3','b.flac','c.mp3'].map(name=>inspect(file(name),45)))
    assert.ok(a.drop<18 && b.drop>18 && b.cut>15000 && b.cut<18000,JSON.stringify([a.drop,b.drop,b.cut]))
    assert.ok(distance(a.print,mp3.print)<alike)
    assert.deepEqual(broken,{broken:true})
    await assert.rejects(inspect(file('lipsa.mp3'),1))
  } finally {rmSync(folder,{recursive:true,force:true})}
})
