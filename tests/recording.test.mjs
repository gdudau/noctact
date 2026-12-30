import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,readdir,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {record} from '../apps/desktop/tape.cjs'
import {readWav,weight} from '../packages/recording/format.ts'
import {resampler} from '../packages/recording/resample.cjs'
import {encode,header,valid} from '../packages/recording/wav.cjs'
import {clock} from '../packages/recording/clock.ts'
import {createLimiter} from '../packages/audio/limiter.ts'

const pcm = {type:'wav',format:'pcm',bits:16,rate:0}
const flat = (frames,value=0)=>new Float32Array(2*frames).fill(value)
const date = new Date(2026,11,28,4,5,6)
async function folder(t) {
  const path = await mkdtemp(join(tmpdir(),'deckforge-rec-'))
  t.after(()=>rm(path,{recursive:true,force:true}))
  return path
}
const sizes = data=>[data.readUInt32LE(4)+8,data.readUInt32LE(40)+44]

test('înregistrarea este un WAV complet, cu blocurile în ordine',async t=>{
  const place = join(await folder(t),'NOCTACT')
  const tape = await record(place,48000,pcm,{date})
  assert.equal(tape.name,'NOCTACT 2026-12-28 04-05-06.wav')
  for (let i=1;i<=50;i++) tape.write(flat(960,i/32767))
  const saved = await tape.finish()
  assert.deepEqual(saved,{name:tape.name,seconds:1,problem:undefined})
  const data = await readFile(join(place,tape.name))
  assert.equal(data.length,192044)
  assert.deepEqual(sizes(data),[data.length,data.length])
  assert.deepEqual([data.readUInt16LE(22),data.readUInt32LE(24),data.readUInt16LE(34)],[2,48000,16])
  for (let i=1;i<=50;i++) assert.ok([0,1919].every(n=>data.readInt16LE(44+(i-1)*3840+2*n)===i))
})

test('o înregistrare existentă nu se suprascrie',async t=>{
  const place = await folder(t)
  for (let i=0;i<2;i++) await (await record(place,44100,pcm,{date})).finish()
  assert.deepEqual((await readdir(place)).sort(),['NOCTACT 2026-12-28 04-05-06 (2).wav','NOCTACT 2026-12-28 04-05-06.wav'])
})

test('antetul este valid și înainte de oprire, pentru o închidere forțată',async t=>{
  const place = await folder(t)
  const tape = await record(place,48000,pcm,{date,pace:0})
  tape.write(flat(1000,.1))
  let data
  for (let i=0;i<200 && data?.readUInt32LE(40)!==4000;i++) {
    await new Promise(done=>setTimeout(done,10))
    data = await readFile(join(place,tape.name))
  }
  assert.deepEqual(sizes(data),[4044,4044])
  await tape.finish()
})

test('discul plin refuză pornirea sau oprește singur, cu fișierul păstrat',async t=>{
  const place = await folder(t)
  await assert.rejects(record(place,48000,pcm,{free:async()=>1000}),{code:'ENOSPC'})
  assert.deepEqual(await readdir(place),[])
  let left = 1e12
  const saved = await new Promise((failed,reject)=>{
    record(place,48000,pcm,{date,pace:0,free:async()=>left,failed}).then(tape=>{
      left = 1000
      tape.write(flat(48000,.1))
    },reject)
  })
  assert.deepEqual([saved.problem,saved.seconds],['ENOSPC',1])
  assert.deepEqual(sizes(await readFile(join(place,saved.name))),[192044,192044])
})

test('limita formatului și un disc prea lent opresc înregistrarea',async t=>{
  const place = await folder(t)
  const run = (options,frames,count)=>new Promise((failed,reject)=>{
    record(place,48000,pcm,{...options,failed}).then(tape=>{for (let i=0;i<count;i++) tape.write(flat(frames))},reject)
  })
  const limited = await run({limit:10000},1000,3)
  assert.equal(limited.problem,'LIMIT')
  assert.equal(sizes(await readFile(join(place,limited.name)))[0],8044)
  assert.equal((await run({},2200000,2)).problem,'SLOW')
})

test('captura păstrează canalele, liniștea și ultimul bloc incomplet',async()=>{
  let Tape
  const sent = []
  globalThis.AudioWorkletProcessor = class {port = {postMessage:data=>sent.push(data)}}
  globalThis.registerProcessor = (_,value)=>{Tape = value}
  await import('../packages/recording/tape.worklet.js')
  const tape = new Tape()
  const out = [[new Float32Array(128),new Float32Array(128)]]
  for (let i=0;i<96;i++) tape.process([[new Float32Array(128).fill(.5),new Float32Array(128).fill(-2)]],out)
  assert.equal(sent.length,1)
  assert.equal(tape.process([[]],out),true)
  tape.port.onmessage({data:'stop'})
  assert.equal(tape.process([[]],out),false)
  const [full,rest,end] = sent
  assert.deepEqual([...new Float32Array(full).subarray(0,4)],[.5,-2,.5,-2])
  assert.equal(full.byteLength,12288*8)
  assert.equal(rest.byteLength,128*8)
  assert.ok(new Float32Array(rest).every(value=>value===0))
  assert.equal(end,null)
  assert.ok(out[0].every(side=>side.every(value=>value===0)))
})

test('înregistrarea se ia după limitator',()=>{
  class Stub {connect(node) {this.next = node; return node}}
  globalThis.GainNode = globalThis.DynamicsCompressorNode = Stub
  const input = new Stub(), speakers = new Stub()
  const output = createLimiter({},input,speakers)
  assert.equal(input.next.next,output)
  assert.equal(output.next,speakers)
})

test('durata se afișează cu ore doar când este nevoie',()=>{
  assert.deepEqual([0,65,3599.9,3725].map(clock),['0:00','1:05','59:59','1:02:05'])
})

test('antetul descrie fiecare codare, iar eșantioanele au numărul cerut de biți',()=>{
  const samples = new Float32Array([1,-1,.5,-1.5])
  for (const [format,bits,tag,length] of [['pcm',16,1,44],['pcm',24,1,44],['pcm',32,1,44],['float',32,3,58],['extensible',24,0xfffe,68]]) {
    const kind = {format,bits,rate:44100}
    const data = Buffer.from(encode(kind,samples)), head = Buffer.from(header(kind,data.length))
    assert.equal(head.length,length)
    assert.equal(data.length,4*bits/8)
    assert.deepEqual([head.readUInt16LE(20),head.readUInt32LE(24),head.readUInt32LE(28),head.readUInt16LE(34)],[tag,44100,44100*bits/4,bits])
    assert.equal(head.readUInt32LE(4),length-8+data.length)
    assert.equal(head.readUInt32LE(length-4),data.length)
    if (format==='float') assert.equal(data.readFloatLE(12),-1.5)
    else {
      const top = 2**(bits-1)-1, at = i=>data.readIntLE(i*bits/8,bits/8)
      assert.deepEqual([at(0),at(1),at(3)],[top,-top,-top])
      assert.ok(Math.abs(at(2)-top/2)<=1)
    }
  }
})

test('conversia de frecvență păstrează durata și tonul și oprește frecvențele prea înalte',()=>{
  const tone = (rate,hz,count)=>{
    const data = new Float32Array(2*count)
    for (let i=0;i<count;i++) data[2*i] = .5*Math.sin(2*Math.PI*hz*i/rate),data[2*i+1] = .25
    return data
  }
  function convert(from,to,input) {
    const stream = resampler(from,to), parts = []
    for (let at=0,step=2;at<input.length;at+=step,step = step%3000+734) parts.push(...stream.push(input.subarray(at,at+step)))
    return new Float32Array([...parts,...stream.end()])
  }
  for (const [from,to] of [[48000,44100],[44100,48000],[48000,96000],[96000,44100],[192000,44100]]) {
    const output = convert(from,to,tone(from,1000,from/5))
    assert.equal(output.length,2*to/5,from+' → '+to)
    const ideal = tone(to,1000,to/5)
    let worst = 0
    for (let i=2000;i<output.length-2000;i++) worst = Math.max(worst,Math.abs(output[i]-ideal[i]))
    assert.ok(worst<2e-5,from+' → '+to+': '+worst)
  }
  const high = convert(96000,44100,tone(96000,26000,19200))
  let left = 0
  for (let i=2000;i<high.length-2000;i+=2) left = Math.max(left,Math.abs(high[i]))
  assert.ok(left<2e-5,'a rămas '+left)
})

test('fișierul convertit are durata mixului',async t=>{
  const place = await folder(t)
  const tape = await record(place,48000,{type:'wav',format:'extensible',bits:24,rate:44100},{date})
  for (let i=0;i<10;i++) tape.write(flat(4800,.25))
  const saved = await tape.finish()
  assert.equal(saved.seconds,1)
  assert.equal((await readFile(join(place,saved.name))).length,68+44100*6)
})

test('reglajele WAV greșite revin la o combinație validă',()=>{
  assert.deepEqual(readWav(),{format:'pcm',bits:16,rate:0})
  assert.deepEqual(readWav({format:'float',bits:16,rate:44100}),{format:'float',bits:32,rate:44100})
  assert.deepEqual(readWav({format:'mp3',bits:24,rate:12}),{format:'pcm',bits:24,rate:0})
  assert.ok(valid(readWav()) && !valid({format:'float',bits:16,rate:0}) && !valid({format:'toString',bits:16,rate:0}) && !valid())
  assert.deepEqual(weight(readWav(),48000),{size:690,hours:6.2})
})
