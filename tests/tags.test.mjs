import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { catalog } from '../apps/desktop/catalog.cjs'
import { ffmpeg } from '../apps/desktop/ffmpeg.cjs'
import { probe } from '../apps/desktop/metadata.cjs'
import { musicTags } from '../apps/desktop/musicTags.cjs'
import { readTags } from '../packages/android/tags/read.ts'
import { retag } from '../packages/android/tags/retag.ts'

const heard = async data=>musicTags(await readTags(async(at,length)=>new Uint8Array(data.subarray(at,at+length)),data.length))
const u32 = value=>{
  const data = Buffer.alloc(4)
  data.writeUInt32BE(value)
  return data
}
const safe = value=>Buffer.from([value>>21&127,value>>14&127,value>>7&127,value&127])
const frame = (name,body,flags=0)=>Buffer.concat([Buffer.from(name),u32(body.length),Buffer.from([0,flags]),body])
const tag = (version,flags,...frames)=>{
  const body = Buffer.concat(frames)
  return Buffer.concat([Buffer.from('ID3'),Buffer.from([version,0,flags]),safe(body.length),body])
}
const wide = text=>Buffer.concat([Buffer.from([255,254]),Buffer.from(text,'utf16le')])
const latin = text=>Buffer.from('\0'+text,'latin1')

test('etichetele BPM și Key se citesc pe Android la fel ca pe calculator',async t=>{
  const folder = mkdtempSync(join(tmpdir(),'noctact-tags-'))
  t.after(()=>rmSync(folder,{recursive:true,force:true}))
  const make = (name,...args)=>{
    const path = join(folder,name)
    execFileSync(ffmpeg,['-v','error','-f','lavfi','-i','sine=d=1',...args,path])
    return path
  }
  const files = [
    make('trei.mp3','-id3v2_version','3','-metadata','TBPM=126','-metadata','TKEY=Am'),
    make('patru.mp3','-id3v2_version','4','-metadata','TBPM=93,5','-metadata','initialkey=8A'),
    make('a.flac','-metadata','BPM=140','-metadata','INITIALKEY=Fă#m'),
    make('a.ogg','-c:a','libvorbis','-metadata','BPM=174','-metadata','KEY=C'),
    make('a.opus','-c:a','libopus','-metadata','TEMPO=100'),
    make('a.m4a','-metadata','tmpo=128'),
    make('gol.mp3'),make('gol.m4a'),make('gol.wav')
  ]
  const found = []
  for (const path of files) {
    const {bpm,musicalKey} = await heard(readFileSync(path))
    const desktop = await probe(path)
    assert.deepEqual({bpm,musicalKey},{bpm:desktop.tagBpm,musicalKey:desktop.musicalKey},path)
    found.push(bpm)
  }
  assert.deepEqual(found,[126,93.5,140,174,100,128,null,null,null])
})

test('formele mai rare ale etichetei ID3',async()=>{
  const picture = frame('APIC',Buffer.alloc(100000,7))
  const pair = Buffer.concat([Buffer.from([1]),wide('initialkey\0'),wide('Ebm')])
  assert.deepEqual(await heard(tag(3,0,picture,frame('TBPM',Buffer.concat([Buffer.from([1]),wide('127')])),frame('TXXX',pair))),
    {bpm:127,musicalKey:'Ebm'})
  // Octeții protejați au un zero după fiecare 255.
  const raw = frame('TKEY',Buffer.concat([Buffer.from([1]),wide('5A')]))
  const escaped = Buffer.from([...raw].flatMap(byte=>byte===255 ? [255,0] : [byte]))
  assert.equal((await heard(tag(3,128,escaped))).musicalKey,'5A')
  const old = Buffer.concat([Buffer.from('TBP'),Buffer.from([0,0,4]),latin('88\0')])
  assert.equal((await heard(tag(2,0,old))).bpm,88)
  // Textul comprimat este sărit, iar cel de după el rămâne.
  assert.equal((await heard(tag(3,0,frame('TBPM',latin('99'),128),frame('TKEY',latin('2A'))))).musicalKey,'2A')
})

test('ID3 dintr-un WAV și etichetele libere dintr-un MP4',async()=>{
  const id3 = tag(3,0,frame('TBPM',latin('132'))), length = Buffer.alloc(4)
  length.writeUInt32LE(id3.length)
  const wav = Buffer.concat([Buffer.from('RIFF\0\0\0\0WAVEdata'),Buffer.from([3,0,0,0,1,2,3,0]),Buffer.from('id3 '),length,id3])
  assert.equal((await heard(wav)).bpm,132)
  const box = (name,...parts)=>{
    const body = Buffer.concat(parts)
    return Buffer.concat([u32(body.length+8),Buffer.from(name),body])
  }
  const zero = Buffer.alloc(4), text = value=>box('data',u32(1),zero,Buffer.from(value))
  const free = box('----',box('mean',zero,Buffer.from('com.apple.iTunes')),box('name',zero,Buffer.from('initialkey')),text('9B'))
  const mp4 = Buffer.concat([box('ftyp',Buffer.from('M4A \0\0\0\0')),box('mdat',Buffer.alloc(70000)),
    box('moov',box('trak',zero),box('udta',box('meta',zero,box('hdlr',zero),box('ilst',box('tmpo',box('data',u32(21),zero,Buffer.from([0,121]))),free))))])
  assert.deepEqual(await heard(mp4),{bpm:121,musicalKey:'9B'})
})

test('fișierele stricate sau tăiate nu blochează citirea',async()=>{
  const good = tag(4,0,frame('TBPM',latin('120')))
  for (let cut=0;cut<good.length;cut+=3) await heard(good.subarray(0,cut))
  // Cât timp o piesă se adaugă, mărimea ei nu este cunoscută.
  const open = Buffer.from('\0\0\0\x10ftypM4A \0\0\0\0\0\0\0\0mdat1234','latin1')
  const read = async(at,length)=>new Uint8Array(open.subarray(at,at+length))
  assert.deepEqual(await readTags(read,Infinity),{})
  let seed = 7
  const noise = Buffer.from(Array.from({length:5000},()=>(seed = seed*16807%2147483647)&255))
  for (const start of ['ID3\x03\0\0\x7f\x7f\x7f\x7f','fLaC','OggS','\0\0\0\x18ftyp','RIFFxxxxWAVE',''])
    await heard(Buffer.concat([Buffer.from(start,'latin1'),noise])).catch(()=>{})
})

test('piesele adăugate înainte primesc etichetele o singură dată, fără să piardă ce s-a măsurat',async()=>{
  const db = catalog(':memory:'), saved = new Map(), news = []
  const store = {getItem:key=>saved.get(key)??null,setItem:(key,value)=>saved.set(key,value)}
  const rows = db.insert(['unu','doi','trei'].map(name=>({path:'/Music/'+name+'.mp3',size:1,modified:5})))
  for (const row of rows.slice(0,2)) db.heard(db.update(row,{title:null,artist:null,album:null,duration:9,cover:null}),{bpm:120,key:'8A'})
  const read = async path=>path.includes('unu') ? {bpm:60,musicalKey:'1B'} : {bpm:null,musicalKey:null}
  await retag(db,read,data=>news.push(data),store)
  const [one,two,three] = rows.map(({id})=>db.row(id))
  assert.deepEqual([one.bpm,one.tagBpm,one.musicalKey],[60,60,'1B'])
  assert.deepEqual([two.bpm,two.tagBpm,two.musicalKey,three.indexed],[120,null,'8A',0])
  assert.deepEqual([news.length,news[0].remaining,news[0].rows.length],[1,0,1])
  await retag(db,()=>assert.fail(),()=>assert.fail(),store)
})
