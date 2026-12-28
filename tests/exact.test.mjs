import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { exact, exactBlob, openFile } from '../packages/audio/exact.mjs'
import { frames } from '../packages/audio/mp3Frames.mjs'
import programs from '../apps/desktop/ffmpeg.cjs'
import { available } from '../apps/desktop/mp3File.cjs'

const {ffmpeg,ffprobe} = programs
const ready = await available()
// FFmpeg completes the header of an MP3 file at the end, so it needs a real file.
const folder = mkdtempSync(join(tmpdir(),'deckforge-exact-'))
after(()=>rmSync(folder,{recursive:true,force:true}))
function make(...options) {
  const path = join(folder,'a.mp3')
  execFileSync(ffmpeg,['-v','error','-f','lavfi','-i','aevalsrc=random(0)*lt(mod(t\\,2)\\,1)*0.3:d=6:s=44100',...options,'-y',path])
  return readFileSync(path)
}
const reader = data=>async (at,length)=>data.subarray(at,at+length)

test('cadrele unui MP3 sunt găsite, cu tăcerea adăugată de codor',{skip:!ready},async()=>{
  for (const options of [['-q:a','2'],['-b:a','192k'],['-b:a','64k','-ar','22050']]) {
    const data = make(...options,'-metadata','title='+'x'.repeat(3000)), found = await frames(reader(data),data.length)
    assert.ok(found.start>3000)
    assert.equal(found.end,data.length)
    assert.equal(found.sizes.reduce((sum,size)=>sum+size,0),found.end-found.start)
    assert.equal(found.silence,1105)
    const seconds = found.sizes.length*found.samples/found.rate
    assert.ok(seconds>=6 && seconds<6.2,String(seconds))
  }
  const plain = make('-b:a','128k','-write_xing','0')
  assert.equal((await frames(reader(plain),plain.length)).silence,0)
})

test('MP3-ul cu lista cadrelor are același sunet, la locul lui',{skip:!ready},async()=>{
  const data = make('-q:a','2'), blob = await exactBlob(new Blob([data]))
  const input = Buffer.from(await blob.arrayBuffer())
  const list = args=>execFileSync(ffprobe,['-v','error',...args,'-of','csv=p=0','-i','pipe:0'],{input,maxBuffer:1<<24}).toString().trim()
  assert.match(list(['-show_entries','stream=codec_name,sample_rate']),/^mp3,44100/)
  const packets = list(['-show_entries','packet=pts,size']).split('\n').map(line=>line.split(',').map(Number))
  const {sizes} = await frames(reader(data),data.length)
  assert.deepEqual(packets.map(([,size])=>size),[...sizes])
  // The silence of the encoder comes before zero, and each frame has its own place after it.
  assert.deepEqual(packets.slice(0,3).map(([time])=>time),[-1152,0,1152])
})

test('un fișier străin sau stricat rămâne neschimbat',async()=>{
  for (const data of [new Uint8Array(0),new Uint8Array(200000),Buffer.from('RIFF....WAVE'),Uint8Array.of(255,251,144,0)])
    assert.equal(await exact(reader(data),data.length),undefined)
})

test('fișierul ales primește o adresă, iar unul abandonat nu mai ajunge pe deck',async t=>{
  t.mock.method(URL,'createObjectURL',blob=>blob.type||'fișier')
  const given = []
  const file = name=>Object.assign(new Blob([new Uint8Array(500)]),{name})
  openFile(file('a.wav'),url=>given.push(url))
  assert.deepEqual(given,['fișier'])
  openFile(file('b.mp3'),url=>given.push('b '+url))
  openFile(file('c.mp3'),url=>given.push('c '+url))()
  await new Promise(done=>setTimeout(done,50))
  assert.deepEqual(given,['fișier','b fișier'])
})
