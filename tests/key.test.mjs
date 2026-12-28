import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createKeyFinder } from '../packages/audio/key.mjs'
import { camelot, code, fits, named, rank } from '../packages/audio/harmony.mjs'
import { sorted } from '../packages/library/order.ts'
import { reader } from '../apps/desktop/samples.cjs'
import { probe } from '../apps/desktop/metadata.cjs'
import analyzer from '../apps/desktop/analyze.cjs'

const rate = 12000
const steps = {minor:[[0,3,7],[5,8,12],[7,10,14],[0,3,7]],major:[[0,4,7],[5,9,12],[7,11,14],[0,4,7]]}
// Tonic, subdominant and dominant with a bass note, two seconds each.
function song(tonic,mode,{cents=0,seconds=24}={}) {
  const data = new Float32Array(seconds*rate)
  const pitch = note=>440*2**((note-69+cents/100)/12)
  for (let i=0;i<data.length;i++) {
    const chord = steps[mode][Math.floor(i/rate/2)%4]
    for (const note of [chord[0]-24,...chord]) {
      const angle = 2*Math.PI*pitch(60+tonic+note)*i/rate
      data[i] += .1*Math.sin(angle)+.05*Math.sin(2*angle)+.03*Math.sin(3*angle)
    }
  }
  return data
}
function hear(data) {
  const finder = createKeyFinder(rate)
  finder.feed(data)
  return finder.result()
}

test('tonalitatea se recunoaște în toate cele 24 de variante',()=>{
  for (const mode of ['minor','major']) {
    for (let tonic=0;tonic<12;tonic++) assert.equal(hear(song(tonic,mode)),code(tonic,mode==='minor'))
  }
})

test('acordajul diferit de 440 Hz și bucățile inegale nu schimbă răspunsul',()=>{
  assert.equal(hear(song(9,'minor',{cents:35})),'8A')
  assert.equal(hear(song(9,'minor',{cents:-35})),'8A')
  const data = song(9,'minor'), finder = createKeyFinder(rate)
  for (let i=0;i<data.length;i+=777) finder.feed(data.subarray(i,i+777))
  assert.equal(finder.result(),'8A')
})

test('tobele și liniștea nu primesc o tonalitate',()=>{
  const drums = Float32Array.from({length:rate*20},(_,i)=>{
    const beat = i%6000
    return Math.exp(-beat/900)*Math.sin(2*Math.PI*55*beat/rate)+.3*Math.exp(-((i+3000)%6000)/300)*(((i*7919)%2003)/1001-1)
  })
  assert.equal(hear(drums),undefined)
  assert.equal(hear(new Float32Array(rate*5)),undefined)
  assert.equal(hear(new Float32Array(10)),undefined)
})

test('etichetele scrise diferit înseamnă aceeași poziție Camelot',()=>{
  for (const key of ['8A','08a','Am','A minor','a min']) assert.deepEqual(camelot(key),{n:8,minor:true},key)
  assert.deepEqual(camelot('F#m'),camelot('11A'))
  assert.deepEqual(camelot('Gbm'),camelot('F♯m'))
  assert.deepEqual(camelot('CM'),{n:8,minor:false})
  for (const key of ['13A','0B','H','techno','',null,undefined]) assert.equal(camelot(key),undefined)
  assert.deepEqual(['8A','8B','1A','12B'].map(named),['Am','C','G#m','E'])
})

test('compatibile sunt vecinele de pe cerc și relativa',()=>{
  const list = ['7A','9A','8A','8B','10A','9B','Em']
  assert.deepEqual(list.filter(key=>fits('Am',key)),['7A','9A','8A','8B','Em'])
  assert.equal(fits('12A','1A'),true)
  assert.equal(fits('8A',null),null)
  const tracks = ['10A','Am','2B',null,'2A'].map((musicalKey,i)=>({id:String(i),musicalKey,file:{size:1}}))
  assert.deepEqual(sorted(tracks,{field:'musicalKey',desc:false}).map(track=>track.musicalKey),['2A','2B','Am','10A',null])
  assert.ok(rank('8A')<rank('8B'))
})

test('eșantioanele tăiate la jumătate între două bucăți se refac',()=>{
  const samples = [1,-2,300,-32768,32767]
  const bytes = Buffer.alloc(10)
  samples.forEach((value,i)=>bytes.writeInt16LE(value,i*2))
  const got = [], push = reader(part=>got.push(...part))
  for (const [from,to] of [[0,1],[1,4],[4,9],[9,10]]) push(bytes.subarray(from,to))
  assert.deepEqual(got,samples)
})

test('un fișier fără etichetă primește tonalitatea la import și pe deck',async t=>{
  if (spawnSync('ffprobe',['-version']).error) return t.skip()
  const folder = mkdtempSync(join(tmpdir(),'dga23-'))
  t.after(()=>rmSync(folder,{recursive:true,force:true}))
  const input = Buffer.from(song(2,'minor').buffer)
  const write = (name,...tags)=>{
    const path = join(folder,name)
    assert.equal(spawnSync('ffmpeg',['-v','error','-f','f32le','-ar','12000','-ac','1','-i','pipe:0',...tags,path],{input}).status,0)
    return path
  }
  const plain = await probe(write('a.flac'))
  assert.deepEqual([plain.musicalKey,plain.measuredKey],[null,'7A'])
  const tagged = await probe(write('b.flac','-metadata','INITIALKEY=8A','-metadata','BPM=120'))
  assert.deepEqual([tagged.musicalKey,tagged.measuredKey],['8A',null])
  assert.equal((await analyzer.analyze(join(folder,'a.flac'),24,new AbortController().signal)).key,'7A')
})
