import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createReadStream, existsSync, mkdtempSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createDecks } from '../apps/desktop/decks.cjs'
import { createSounds } from '../apps/desktop/sounds.cjs'
import { createWaves } from '../apps/desktop/waves.cjs'

// Twenty seconds in which every second has its own constant level.
function wav(path) {
  const rate = 24000, data = Buffer.alloc(44+20*rate*2)
  data.write('RIFF')
  data.writeUInt32LE(data.length-8,4)
  data.write('WAVEfmt ',8)
  data.writeUInt32LE(16,16)
  data.writeUInt16LE(1,20)
  data.writeUInt16LE(1,22)
  data.writeUInt32LE(rate,24)
  data.writeUInt32LE(rate*2,28)
  data.writeUInt16LE(2,32)
  data.writeUInt16LE(16,34)
  data.write('data',36)
  data.writeUInt32LE(data.length-44,40)
  for (let i=0;i<20*rate;i++) data.writeInt16LE(1000*Math.floor(i/rate),44+i*2)
  writeFileSync(path,data)
}
function setup(t,stream=false) {
  const folder = mkdtempSync(join(tmpdir(),'decks-'))
  t.after(()=>rmSync(folder,{recursive:true,force:true}))
  const file = join(folder,'a.wav')
  wav(file)
  const opened = [], learned = []
  const sounds = createSounds(join(folder,'scratch'))
  const waves = createWaves(join(folder,'waves'),1)
  const decks = createDecks({sounds,waves,learn:(id,{key})=>learned.push([id,key]),async open(id) {
    opened.push(id)
    return id==='lipsă' ? undefined : stream ? createReadStream(file) : file
  }})
  return {folder,file,decks,waves,opened,learned}
}
const level = bytes=>new Int16Array(bytes.slice().buffer)[0]
async function heard(decks,id,at) {
  for (let i=0;i<200;i++) {
    const bytes = await decks.sound(0,id,at)
    if (bytes?.length) return bytes
    await new Promise(done=>setTimeout(done,20))
  }
}

test('analiza lasă sunetul pe disc, iar a doua oară forma de undă vine din memorie',async t=>{
  const {folder,file,decks,waves,learned} = setup(t)
  const first = await decks.measure(0,'1',20)
  assert.equal(first.peaks.length,2400)
  const bytes = await decks.sound(0,'1',7.5)
  assert.equal(level(bytes),7000)
  assert.equal(bytes.length,12*24000*2)
  assert.equal((await decks.sound(0,'1',19)).length,48000)
  while (!await waves.read(file,20)) await new Promise(done=>setTimeout(done,10))
  const again = await decks.measure(0,'1',20)
  assert.deepEqual(again,first)
  assert.equal(level(await heard(decks,'1',4)),4000)
  assert.equal(learned.length,2)
  utimesSync(file,1,1)
  assert.equal(await waves.read(file,20),undefined)
  decks.stop()
  await new Promise(done=>setTimeout(done,50))
  assert.deepEqual(readdirSync(join(folder,'scratch')),[])
})

test('o piesă neanalizată de pe server se decodează la prima atingere, o singură dată',async t=>{
  const {decks,opened} = setup(t,true)
  await Promise.all([decks.sound(0,'jellyfin:1',3),decks.sound(0,'jellyfin:1',3)])
  assert.equal(level(await heard(decks,'jellyfin:1',3)),3000)
  assert.deepEqual(opened,['jellyfin:1'])
  assert.equal(await decks.sound(1,'lipsă',0),null)
  assert.equal(await decks.measure(1,'lipsă',20),null)
  decks.stop()
})

test('se păstrează doar formele de undă folosite recent',async t=>{
  const {folder,file,waves} = setup(t)
  const wave = {peaks:new Uint8Array(2),bands:new Uint8Array(6),tones:new Uint8Array(24).fill(7)}
  await waves.write(file,1,wave)
  const [old] = readdirSync(join(folder,'waves'))
  utimesSync(join(folder,'waves',old),1,1)
  await waves.write(file,2,wave)
  await waves.prune()
  assert.ok(!existsSync(join(folder,'waves',old)))
  const {bands,tones} = await waves.read(file,2)
  assert.deepEqual([bands,tones],[wave.bands,wave.tones])
  assert.ok(statSync(file).size)
})
