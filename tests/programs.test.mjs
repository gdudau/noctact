import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { catalog } from '../apps/desktop/catalog.cjs'
import { parse } from '../apps/desktop/traktor.cjs'
import { facts, label } from '../apps/desktop/seratoTags.cjs'
import { beatgrid, field, flac, id3, markers, mp4, wav, wide } from './helpers/serato.mjs'

const { load } = createRequire(import.meta.url)('../apps/desktop/collection.cjs')

function setup(t) {
  const folder = mkdtempSync(join(tmpdir(),'programe-'))
  const db = catalog(join(folder,'library.sqlite'))
  t.after(()=>{
    db.close()
    rmSync(folder,{recursive:true,force:true})
  })
  return {db,folder,write(name,data) {
    const path = join(folder,name)
    mkdirSync(dirname(path),{recursive:true})
    writeFileSync(path,data)
    return path
  }}
}
const entry = (file,inside,info='')=>`<ENTRY TITLE="a > b" ARTIST="x"><LOCATION DIR="/:Muzica/:House &amp; co/:" FILE="${file}" VOLUME="D:" VOLUMEID="1"></LOCATION>
<INFO BITRATE="320000" ${info}></INFO><TEMPO BPM="125.000000" BPM_QUALITY="100"></TEMPO>${inside}</ENTRY>`
const cue = (name,type,start,pad)=>`<CUE_V2 NAME="${name}" DISPL_ORDER="0" TYPE="${type}" START="${start}" LEN="0" REPEATS="-1" HOTCUE="${pad}"></CUE_V2>`
const nml = (entries,nodes='')=>`<?xml version="1.0" encoding="UTF-8" standalone="no" ?><NML VERSION="19"><HEAD COMPANY="www.native-instruments.com" PROGRAM="Traktor"></HEAD>
<COLLECTION ENTRIES="2">${entries}</COLLECTION><SETS ENTRIES="0"></SETS><PLAYLISTS><NODE TYPE="FOLDER" NAME="$ROOT"><SUBNODES COUNT="1">${nodes}</SUBNODES></NODE></PLAYLISTS></NML>`

test('piesa din Traktor aduce grila, reperele, ratingul, culoarea și tonalitatea',async()=>{
  const {tracks:[a,b,c],lists} = await parse(nml(
    entry('a.mp3',`<MUSICAL_KEY VALUE="21"></MUSICAL_KEY>${cue('AutoGrid',4,'100.5',-1)}${cue('AutoGrid',0,'100.5',0)}${cue('Drop',0,'30100.5',1)}${cue('Buclă',5,'60100.5',7)}`,'RANKING="255" COLOR="5" FILESIZE="9"')+
    entry('b.wav',`<CUE_V2 NAME="x" TYPE="4" START="0" HOTCUE="-1"><GRID BPM="125"/></CUE_V2><CUE_V2 NAME="y" TYPE="4" START="9000" HOTCUE="-1"><GRID BPM="126"/></CUE_V2>${cue('Intro',0,'5000',-1)}`)+
    entry('c.flac','')+entry('mix.set',''),
    `<NODE TYPE="FOLDER" NAME="Club"><SUBNODES COUNT="1"><NODE TYPE="PLAYLIST" NAME="Vineri"><PLAYLIST ENTRIES="1" TYPE="LIST"><ENTRY><PRIMARYKEY TYPE="TRACK" KEY="D:/:Muzica/:House &amp; co/:a.mp3"></PRIMARYKEY></ENTRY></PLAYLIST></NODE></SUBNODES></NODE>
    <NODE TYPE="SMARTLIST" NAME="S"><SMARTLIST><SEARCH_EXPRESSION QUERY="x"/></SMARTLIST></NODE><NODE TYPE="PLAYLIST" NAME="_LOOPS"><PLAYLIST/></NODE>`))
  assert.equal(a.path,'D:/Muzica/House & co/a.mp3')
  assert.deepEqual([a.rating,a.key,a.tags,a.size],[5,'8A',32,9216])
  assert.equal(a.grid.bpm,125)
  assert.ok(Math.abs(a.grid.offset-.1005)<1e-6 && Math.abs(a.grid.bar-.1005)<1e-6)
  assert.deepEqual(a.cues,[[1,30.1005],[7,60.1005]])
  assert.deepEqual([b.grid,b.cues,c.grid,c.key],[undefined,[[0,5]],undefined,null])
  assert.deepEqual(lists,[{name:'Club / Vineri',byPlace:true,keys:[a.location]}])
  await assert.rejects(parse('<DJ_PLAYLISTS>'),{code:'INVALID'})
})

test('datele Serato se citesc din MP3, WAV, FLAC și M4A',async t=>{
  const {write} = setup(t)
  const items = {'Serato Markers2':markers([[0,254],[3,125472],[7,2000]],[0x99,0x33,0x33]),'Serato BeatGrid':beatgrid([[.3]],115)}
  const files = [['a.mp3',id3(items)],['b.mp3',id3(items,4)],['c.wav',wav(id3(items))],['d.flac',flac(items)],['e.m4a',mp4(items)]]
  for (const [name,data] of files) {
    const found = await facts(write(name,data))
    assert.deepEqual(found.cues,[[0,.254],[3,125.472],[7,2]],name)
    assert.equal(found.grid.bpm,115,name)
    assert.ok(Math.abs(found.grid.offset-.3)<1e-6,name)
    assert.equal(found.tags,1,name)
  }
  const varied = await facts(write('f.mp3',id3({'Serato BeatGrid':beatgrid([[0,16],[8,4],[9.9]],120)})))
  const steady = await facts(write('g.mp3',id3({'Serato BeatGrid':beatgrid([[0,16],[8,4],[10]],120)})))
  assert.deepEqual([varied.grid,steady.grid.bpm],[undefined,120])
  const nothing = {cues:[],grid:undefined,tags:null}
  for (const data of [Buffer.alloc(0),Buffer.from('ID3'),Buffer.from('fLaC'),id3(items).subarray(0,90),mp4(items).subarray(0,700)])
    assert.deepEqual(await facts(write('h.mp3',data)),nothing)
  assert.deepEqual([[255,255,255],[0,0,0],[0,0,204],[255,153,255]].map(label),[null,null,32,128])
})

test('crate-urile Serato devin playlisturi, iar reperele vin din fișierele găsite',async t=>{
  const {db,folder,write} = setup(t)
  const one = write('disc/Muzica/ș unu.mp3',id3({'Serato Markers2':markers([[2,1500]])}))
  write('disc/Muzica/doi.mp3',Buffer.alloc(9))
  const record = (name,...paths)=>paths.map(path=>field('otrk',Buffer.concat([field(name,wide(path)),field('tkey',wide('Am'))])))
  write('disc/_Serato_/database V2',Buffer.concat([field('vrsn',wide('2.0/Serato Scratch LIVE Database')),...record('pfil','Muzica/ș unu.mp3','Muzica/lipsă.mp3','tidal/9')]))
  write('disc/_Serato_/Subcrates/Club%%Vineri.crate',Buffer.concat([field('vrsn',wide('1.0/Serato ScratchLive Crate')),...record('ptrk','Muzica/doi.mp3','Muzica/ș unu.mp3','Muzica/lipsă.mp3')]))
  const asked = []
  const {rows,lists,cues,made,missed,refused} = await load(db,join(folder,'disc'),async(...counts)=>void asked.push(counts),'serato')
  assert.deepEqual(asked,[[1,3]])
  assert.deepEqual([rows.length,made,missed,refused],[2,1,1,1])
  assert.equal(db.path(rows[0].id),one)
  assert.equal(rows[0].userKey,'8A')
  assert.deepEqual(lists.map(({name,tracks})=>[name,tracks]),[['Club / Vineri',[rows[1].id,rows[0].id]]])
  assert.deepEqual(cues.map(({id,slot,position})=>[id,slot,position]),[[rows[0].id,2,1.5]])
  await assert.rejects(load(db,folder,()=>assert.fail(),'serato'),{code:'INVALID'})
})

test('o piesă Traktor mutată se recunoaște după mărimea rotunjită',async t=>{
  const {db,folder,write} = setup(t)
  write('nou/a.mp3',Buffer.alloc(9*1024+500))
  write('nou/b.mp3',Buffer.alloc(20*1024))
  const file = write('collection.nml',nml(entry('a.mp3','','FILESIZE="9"')+entry('b.mp3','','FILESIZE="9"')))
  const result = await load(db,file,async()=>join(folder,'nou'),'traktor')
  assert.deepEqual([result.rows.map(({name})=>name),result.missed],[['a'],1])
})
