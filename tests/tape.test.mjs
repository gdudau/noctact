import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { frames } from '../packages/audio/mp3Frames.mjs'
import { createLame } from '../packages/android/mp3/lame.ts'
import { createTable } from '../packages/android/mp3/table.ts'
import { createTape } from '../packages/android/tape.ts'

const wasm = readFileSync(new URL('../node_modules/wasm-media-encoders/wasm/mp3.wasm',import.meta.url))
// Codorul adevărat, dar fără worker.
async function encoder(start) {
  const lame = await createLame(wasm,start)
  return {encode:async samples=>lame.encode(samples),end:async()=>lame.end(),close() {}}
}
const usual = {type:'mp3',mode:'cbr',bitrate:320,quality:0,rate:0,joint:true}

function device() {
  const disk = {bytes:Buffer.alloc(0),sealed:Buffer.alloc(0),full:false}
  const done = JSON.stringify({value:true})
  globalThis.noctactHost = {
    room:()=>1e12,record:name=>(disk.name = name,done),end:keep=>(disk.kept = keep,done),
    write(data,at) {
      if (disk.full) return JSON.stringify({error:'write failed: ENOSPC (No space left on device)'})
      const part = Buffer.from(data,'base64'), next = Buffer.alloc(Math.max(disk.bytes.length,at+part.length))
      disk.bytes.copy(next)
      part.copy(next,at)
      disk.bytes = next
      return done
    },
    seal(size) {
      if (size>=0) disk.bytes = disk.bytes.subarray(0,size)
      disk.sealed = Buffer.from(disk.bytes)
      return done
    }
  }
  return disk
}
// Zece secunde: un ton, apoi zgomot, ca rata variabilă să se schimbe.
const music = mix=>Array.from({length:40},(_,block)=>Float32Array.from({length:mix/2},(_,i)=>{
  const at = block*mix/4+(i>>1)
  return block<20 ? .4*Math.sin(2*Math.PI*440*at/mix) : .3*Math.sin(at*at)
}))
function probe(t,bytes) {
  const folder = mkdtempSync(join(tmpdir(),'noctact-tape-')), path = join(folder,'mix.mp3')
  t.after(()=>rmSync(folder,{recursive:true,force:true}))
  writeFileSync(path,bytes)
  const {streams:[info],format} = JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',path],{encoding:'utf8'}))
  const raw = execFileSync('ffmpeg',['-v','error','-i',path,'-f','f32le','-ac','1','pipe:1'],{maxBuffer:1e8})
  return {info,format,sound:new Float32Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))}
}

for (const [label,patch,mix,rate] of [['CBR',{},48000,48000],['VBR',{mode:'vbr',quality:2},48000,48000],['VBR la altă frecvență',{mode:'vbr',quality:4,rate:44100},48000,44100],
  ['CBR dintr-un mix la 96 kHz',{bitrate:128},96000,48000]]) test('înregistrarea MP3 pe Android are durata și sunetul corecte: '+label,async t=>{
  const disk = device(), tape = createTape(encoder)
  assert.match((await tape.start(mix,{...usual,...patch})).name,/^NOCTACT .+\.mp3$/)
  for (const block of music(mix)) tape.write(block.buffer)
  const saved = await tape.stop()
  assert.deepEqual([saved.problem,saved.seconds,saved.name],[undefined,10,disk.name])
  const {info,format,sound} = probe(t,disk.bytes)
  assert.deepEqual([info.codec_name,+info.sample_rate,info.channels,format.tags.title+'.mp3'],['mp3',rate,2,disk.name])
  assert.ok(Math.abs(+format.duration-10)<.08,format.duration)
  if (patch.mode!=='vbr') assert.ok(Math.abs(+info.bit_rate-(patch.bitrate??320)*1000)<1000,info.bit_rate)
  let crossings = 0
  for (let i=rate;i<rate*3;i++) if (sound[i]<0!==sound[i+1]<0) crossings++
  assert.ok(Math.abs(crossings/4-440)<1,String(crossings/4))
  // Tabelul numără exact cadrele găsite în fișier.
  const read = async(at,length)=>new Uint8Array(disk.bytes.subarray(at,at+length))
  const found = await frames(read,disk.bytes.length), at = disk.bytes.indexOf(patch.mode==='vbr' ? 'Xing' : 'Info')
  assert.equal(disk.bytes.readUInt32BE(at+8),found.sizes.length)
  assert.equal(disk.bytes.readUInt32BE(at+12),disk.bytes.length-at+36)
})

test('tabelul rămâne corect când bucățile se termină în mijlocul unui cadru',async()=>{
  const lame = await createLame(wasm,{rate:44100,quality:0}), sound = Buffer.concat([...music(44100).map(block=>lame.encode(block)),lame.end()])
  const whole = createTable(44100,true), pieces = createTable(44100,true)
  whole.add(sound)
  for (let at=0,size=1;at<sound.length;at+=size,size=size*7%1009+1) pieces.add(sound.subarray(at,at+size))
  assert.deepEqual(pieces.write(),whole.write())
  const marks = [...whole.write().subarray(52,152)]
  assert.ok(marks.every((mark,i)=>!i || mark>=marks[i-1]) && marks[0]<3 && marks[99]>240,marks.join())
  assert.throws(()=>createTable(44100,true).add(new Uint8Array(100)),{code:'MP3'})
})

test('după o oprire bruscă sau un disc plin rămâne un MP3 bun',async t=>{
  const disk = device(), tape = createTape(encoder), blocks = music(48000)
  t.mock.timers.enable({apis:['Date'],now:Date.now()})
  await tape.start(48000,{...usual,mode:'vbr',quality:0})
  for (const block of blocks.slice(0,20)) tape.write(block.buffer)
  await new Promise(done=>setTimeout(done,300))
  t.mock.timers.tick(5000)
  tape.write(blocks[20].buffer)
  await new Promise(done=>setTimeout(done,100))
  assert.ok(Math.abs(+probe(t,disk.sealed).format.duration-5.2)<.15)
  const ended = new Promise(tell=>tape.onEnd(tell))
  disk.full = true
  tape.write(blocks[21].buffer)
  assert.match((await ended).problem,/\S/)
  assert.ok(+probe(t,disk.bytes).format.duration>5)
})

test('dacă LAME nu pornește, fișierul gol este șters',async()=>{
  const disk = device(), error = console.error
  console.error = ()=>{}
  const {problem,name} = await createTape(()=>Promise.reject(Object.assign(Error(),{code:'MP3'}))).start(48000,usual)
  console.error = error
  assert.match(problem,/MP3/)
  assert.deepEqual([name,disk.kept],[undefined,false])
})
