import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { catalog } from '../apps/desktop/catalog.cjs'
import { parse, place } from '../apps/desktop/rekordbox.cjs'

const require = createRequire(import.meta.url)
// Outside Electron the module exports only a path, and the dialogs are not needed here.
const { load } = require('../apps/desktop/collection.cjs')
const near = (a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} ≠ ${b}`)
const wrap = (tracks,nodes='')=>`<?xml version="1.0" encoding="UTF-8"?>
<DJ_PLAYLISTS Version="1.0.0"><PRODUCT Name="rekordbox" Version="6.8.5" Company="AlphaTheta"/>
<COLLECTION Entries="9">${tracks}</COLLECTION>
<PLAYLISTS><NODE Type="0" Name="ROOT" Count="1">${nodes}</NODE></PLAYLISTS></DJ_PLAYLISTS>`
const track = (id,path,extra='',inside='')=>`<TRACK TrackID="${id}" Name="x > y" Location="file://localhost/${path}" ${extra}>${inside}</TRACK>\n`

test('piesa din Rekordbox aduce grila, măsura, reperele, ratingul, culoarea și tonalitatea',async()=>{
  const {tracks:[a,b,c]} = await parse(wrap(
    track(1,'C:/Muzic%C4%83/A%20%26%20B.mp3','Size="12" Rating="204" Tonality="F#m" Colour="0x25FDE9"',
      `<TEMPO Inizio="0.725" Bpm="120.00" Metro="4/4" Battito="3"/><TEMPO Inizio="60.725" Bpm="120.01" Metro="4/4" Battito="1"/>
      <POSITION_MARK Name="" Type="0" Start="9" Num="-1"/><POSITION_MARK Name="Drop" Type="0" Start="32.5" Num="1" Red="40"/>
      <POSITION_MARK Name="" Type="4" Start="64" End="66" Num="7"/><POSITION_MARK Name="" Type="0" Start="70" Num="8"/>`)+
    track(2,'Users/dj/b.wav','Rating="0" Tonality="" Colour=""',
      `<TEMPO Inizio="0.1" Bpm="98" Metro="4/4" Battito="1"/><TEMPO Inizio="30" Bpm="101" Metro="4/4" Battito="1"/>
      <POSITION_MARK Type="0" Start="20" Num="-1"/><POSITION_MARK Type="0" Start="10" Num="-1"/>`)+
    '<TRACK TrackID="3" Name="Stream" Location="file://localhosttidal:tracks:99"/>'))
  assert.equal(a.path,'C:/Muzică/A & B.mp3')
  assert.deepEqual([a.size,a.rating,a.key,a.tags],[12,4,'11A',1<<4])
  assert.equal(a.grid.bpm,120)
  near(a.grid.offset,.225)
  // The third beat is at 0.725, so the bar opened one second earlier and opens again at 1.725.
  near(a.grid.bar,1.725)
  assert.deepEqual(a.cues,[[1,32.5],[7,64]])
  assert.equal(b.path,'/Users/dj/b.wav')
  assert.deepEqual([b.grid,b.rating,b.key,b.tags],[undefined,null,null,null])
  assert.deepEqual(b.cues,[[0,10],[1,20]])
  assert.equal(c.path,undefined)
  assert.equal(place('file://server/share/a.mp3'),undefined)
  await assert.rejects(parse('<html></html>'),{code:'INVALID'})
})

test('dosarele devin parte din numele playlistului',async()=>{
  const long = 'Un dosar cu un nume foarte lung, din care nu mai încape nimic altceva'
  const {lists} = await parse(wrap('',`<NODE Name="Club" Type="0" Count="2"><NODE Name="Vineri &amp; sâmbătă" Type="1" KeyType="0" Entries="2">
    <TRACK Key="1"/><TRACK Key="2"/></NODE><NODE Name="Gol" Type="1" KeyType="0" Entries="0"/></NODE>
    <NODE Name="${long}" Type="0"><NODE Name="Listă" Type="1" KeyType="1"><TRACK Key="file://localhost/a.mp3"/></NODE></NODE>`))
  assert.deepEqual(lists.map(({name})=>name),['Club / Vineri & sâmbătă','Club / Gol','Listă'])
  assert.deepEqual(lists[0].keys,['1','2'])
  assert.equal(lists[2].byPlace,true)
})

function setup(t) {
  const folder = mkdtempSync(join(tmpdir(),'rekordbox-'))
  const db = catalog(join(folder,'library.sqlite'))
  t.after(()=>{
    db.close()
    rmSync(folder,{recursive:true,force:true})
  })
  const write = (name,size)=>{
    const path = join(folder,name)
    mkdirSync(dirname(path),{recursive:true})
    writeFileSync(path,'x'.repeat(size))
    return path
  }
  const save = text=>{
    const file = join(folder,'colectie.xml')
    writeFileSync(file,text)
    return file
  }
  return {db,folder,write,save}
}

test('piesele copiate de pe alt calculator se găsesc în directorul ales',async t=>{
  const {db,folder,write,save} = setup(t)
  write('muzica/House/Album/01 Intro.mp3',5)
  write('muzica/Techno/Album/01 Intro.mp3',6)
  write('muzica/unu.MP3',7)
  write('muzica/altul/doi.mp3',99)
  const file = save(wrap(
    track(1,'D:/Rekordbox/House/Album/01%20Intro.mp3')+track(2,'D:/Rekordbox/Unu.mp3','Size="7"','<POSITION_MARK Type="0" Start="3" Num="0"/>')+
    track(3,'D:/Rekordbox/doi.mp3','Size="8"')+track(4,'D:/Rekordbox/trei.aiff'),
    '<NODE Name="Set" Type="1" KeyType="0"><TRACK Key="2"/><TRACK Key="3"/><TRACK Key="1"/><TRACK Key="2"/></NODE><NODE Name="Doar lipsă" Type="1" KeyType="0"><TRACK Key="3"/></NODE>'))
  const asked = []
  const result = await load(db,file,async(...counts)=>{
    asked.push(counts)
    return join(folder,'muzica')
  })
  assert.deepEqual(asked,[[3,3]])
  assert.deepEqual([result.rows.length,result.made,result.missed,result.refused],[2,1,1,1])
  assert.ok(result.rows[0].folder.endsWith('House/Album'))
  assert.deepEqual(result.lists.map(({name,tracks})=>[name,tracks]),[['Set',[result.rows[1].id,result.rows[0].id]]])
  assert.deepEqual(result.cues.map(({slot,position})=>[slot,position]),[[0,3]])
  // Now the library itself knows where they are, and the playlist is not doubled.
  const again = await load(db,file,async()=>undefined)
  assert.deepEqual([again.rows.length,again.made,again.lists.length],[2,0,1])
  assert.equal(await load(db,file,async()=>null),null)
})

test('importul nu schimbă ce ai ales deja în NOCTACT',async t=>{
  const {db,write,save} = setup(t)
  const [mine,fresh] = [write('a.mp3',1),write('b.mp3',2)]
  const [{id}] = db.insert([{path:mine,size:1,modified:1}])
  db.grid(id,100,.2)
  db.cue(id,4,50)
  db.rate([id],2)
  db.chooseKey(id,'1A')
  const facts = ['Rating="255" Tonality="8A" Colour="0xFF0000"','<TEMPO Inizio="0.1" Bpm="128" Metro="4/4" Battito="1"/><POSITION_MARK Type="0" Start="3" Num="0"/>']
  const {rows,cues} = await load(db,save(wrap([mine,fresh].map((path,i)=>track(i+1,path.slice(1),...facts)).join(''))),()=>assert.fail())
  const show = ({userBpm,rating,userKey,tags})=>[userBpm,rating,userKey,tags]
  assert.deepEqual(rows.map(show),[[100,2,'1A',1],[128,5,'8A',1]])
  assert.deepEqual(cues.filter(cue=>cue.id===id).map(({slot})=>slot),[4])
})
