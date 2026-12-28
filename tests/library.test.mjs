import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { catalog } from '../apps/desktop/catalog.cjs'
import { respond } from '../apps/desktop/media.cjs'
import { probe } from '../apps/desktop/metadata.cjs'
import { createMarkers } from '../packages/sources/markers.mjs'

function setup(t) {
  const folder = mkdtempSync(join(tmpdir(),'dga06-'))
  const path = join(folder,'piesă locală.flac')
  const filename = join(folder,'library.sqlite')
  const db = catalog(filename)
  t.after(()=>{
    db.close()
    rmSync(folder,{recursive:true,force:true})
  })
  return {folder,path,filename,db}
}

test('repornește SQLite cu titluri, playlist ordonat și Hot Cue la zero',t=>{
  const {folder,path,filename,db} = setup(t)
  const entry = {path,size:100,modified:99}
  const [a,b] = db.insert([entry,{...entry,path:join(folder,'b.mp3')}])
  assert.equal(db.insert([entry])[0].id,a.id)
  assert.equal(db.snapshot().tracks.length,2)
  db.cue(a.id,0,0)
  db.cue(a.id,7,33.2)
  db.cue(a.id,7,null)
  const [{id}] = db.change({action:'create',name:'Set de probă'})
  for (const track of [b.id,a.id,b.id]) db.change({action:'add',id,track})
  db.change({action:'rename',id,name:'Club'})
  db.update(a,{title:'Piesă',artist:'DJ',album:'Album',duration:15,cover:Buffer.from('abc')})
  db.close()
  const reopened = catalog(filename)
  try {
    const data = reopened.snapshot()
    assert.equal(data.tracks[0].name,'Piesă')
    assert.equal(data.tracks[0].cover,1)
    assert.equal(data.tracks[0].path,undefined)
    assert.equal(data.lists[0].name,'Club')
    assert.deepEqual(data.lists[0].tracks,[b.id,a.id])
    const markers = createMarkers()
    markers.restore(data.cues)
    assert.equal(markers.read(a.id)[0],0)
    assert.equal(markers.read(a.id)[7],undefined)
    assert.deepEqual(reopened.change({action:'remove',id,track:b.id})[0].tracks,[a.id])
    reopened.change({action:'delete',id})
    assert.equal(reopened.snapshot().tracks.length,2)
  } finally {reopened.close()}
})

test('fișier modificat la aceeași cale invalidează metadatele vechi',t=>{
  const {db,path} = setup(t)
  const [a] = db.insert([{path,size:10,modified:3}])
  const [b] = db.insert([{path,size:20,modified:4}])
  assert.equal(a.id,b.id)
  assert.equal(db.update(a,{title:'Vechi',album:null,artist:null,duration:1,cover:null}),undefined)
  assert.equal(db.snapshot().tracks[0].indexed,0)
  assert.throws(()=>db.cue(b.id,8,2))
  assert.equal(db.insert([{path:path+'.txt',size:1,modified:5}]).length,0)
})

test('redare parțială, poziționare, fișiere absente și acces doar prin ID',async t=>{
  const {db,path} = setup(t)
  writeFileSync(path,'abcdefghij')
  const [item] = db.insert([{path,size:10,modified:1}])
  const read = range=>respond(db,new Request('deckmedia://local/audio/'+item.id,{
    headers:range?{range}:{}
  }))
  const part = await read('bytes=3-5')
  assert.equal(part.status,206)
  assert.equal(part.headers.get('content-range'),'bytes 3-5/10')
  assert.equal(await part.text(),'def')
  assert.equal(await (await read('bytes=-2')).text(),'ij')
  assert.equal((await read('bytes=11-')).status,416)
  assert.equal(await (await read()).text(),'abcdefghij')
  assert.equal((await respond(db,new Request('deckmedia://local/audio/secret'))).status,404)
  rmSync(path)
  assert.equal((await read()).status,404)
})

test('FLAC local cu titlu, album, artist și copertă JPEG',async t=>{
  const {db,path} = setup(t)
  const result = spawnSync('ffmpeg',['-v','error','-f','lavfi','-i','anullsrc=d=2',
    '-f','lavfi','-i','color=c=blue:s=64x64:d=0.04','-map','0:a','-map','1:v',
    '-c:a','flac','-c:v','png','-disposition:v','attached_pic','-metadata','title=Piesă',
    '-metadata','artist=Artist','-metadata','album=Album',path])
  if (result.error?.code==='ENOENT'||spawnSync('ffprobe',['-version']).error?.code==='ENOENT') return t.skip('FFmpeg indisponibil')
  assert.equal(result.status,0,result.stderr?.toString())
  const meta = await probe(path)
  assert.deepEqual([meta.title,meta.artist,meta.album],['Piesă','Artist','Album'])
  assert.ok(Math.abs(meta.duration-2)<.1)
  const [row] = db.insert([{path,size:statSync(path).size,modified:1}])
  db.update(row,meta)
  const art = await respond(db,new Request('deckmedia://local/art/'+row.id))
  assert.equal(art.headers.get('content-type'),'image/jpeg')
  assert.deepEqual([...new Uint8Array(await art.arrayBuffer()).slice(0,2)],[255,216])
})

test('BPM și tonalitate din FLAC, folder și invalidare la reimport',async t=>{
  const {folder,path,db}=setup(t)
  const result = spawnSync('ffmpeg',['-v','error','-f','lavfi','-i','anullsrc=d=1',
    '-metadata','BPM=128,5','-metadata','INITIALKEY=8A',path])
  if (result.error?.code==='ENOENT'||spawnSync('ffprobe',['-version']).error?.code==='ENOENT') return t.skip()
  const meta = await probe(path)
  const [row] = db.insert([{path,size:12,modified:1}])
  db.update(row,meta)
  const [saved] = db.snapshot().tracks
  assert.equal(saved.bpm,128.5)
  assert.equal(saved.musicalKey,'8A')
  assert.equal(saved.folder,folder.replaceAll('\\','/'))
  const [changed] = db.insert([{path,size:14,modified:2}])
  assert.equal(changed.bpm,null)
  assert.equal(changed.musicalKey,null)
})

test('estimare fără etichete din impulsuri de test la 120 BPM',async t=>{
  const {path}=setup(t)
  const result = spawnSync('ffmpeg',['-v','error','-f','lavfi','-i',
    "aevalsrc=if(lt(mod(t\\,0.5)\\,0.02)\\,0.8*sin(2*PI*440*t)\\,0):s=12000:d=12",path])
  if (result.error?.code==='ENOENT'||spawnSync('ffprobe',['-version']).error?.code==='ENOENT') return t.skip()
  assert.equal(result.status,0,result.stderr?.toString())
  const meta = await probe(path)
  assert.ok(Math.abs(meta.bpm-120)<1,String(meta.bpm))
  assert.equal(meta.musicalKey,null)
})

test('migrarea 0.8 păstrează piesele, playlisturile și reperele, apoi reindexează o dată',async t=>{
  const {db,filename,path} = setup(t)
  const [row] = db.insert([{path,size:12,modified:1}])
  db.cue(row.id,2,15)
  const [list] = db.change({action:'create',name:'Set'})
  db.change({action:'add',id:list.id,track:row.id})
  db.close()
  const {DatabaseSync} = await import('node:sqlite')
  const old = new DatabaseSync(filename)
  old.exec('ALTER TABLE tracks DROP COLUMN bpm; ALTER TABLE tracks DROP COLUMN musicalKey; UPDATE tracks SET indexed=1')
  old.close()
  const upgraded = catalog(filename)
  const data = upgraded.snapshot()
  assert.equal(data.tracks[0].indexed,0)
  assert.equal(data.cues[0].position,15)
  assert.deepEqual(data.lists[0].tracks,[row.id])
  upgraded.update(row,{title:'Test',artist:null,album:null,duration:20,cover:null,bpm:121,musicalKey:'Am'})
  upgraded.close()
  const again = catalog(filename)
  assert.equal(again.snapshot().tracks[0].indexed,1)
  assert.equal(again.snapshot().tracks[0].musicalKey,'Am')
  again.close()
})

test('BPM-ul ales rămâne după reindexare și repornire',t=>{
  const {db,filename,path} = setup(t)
  const [row] = db.insert([{path,size:12,modified:1}])
  const meta = {title:null,artist:null,album:null,duration:20,cover:null,bpm:87,musicalKey:null}
  db.update(row,meta)
  db.grid(row.id,174)
  assert.throws(()=>db.tempo(row.id,NaN),/Tempo/)
  const [changed] = db.insert([{path,size:13,modified:2}])
  assert.equal(db.update(changed,meta).bpm,174)
  db.close()
  const again = catalog(filename)
  assert.equal(again.snapshot().tracks[0].userBpm,174)
  again.close()
})

test('BPM-ul măsurat pe deck înlocuiește eticheta, iar alegerea are prioritate',t=>{
  const {db,path} = setup(t)
  const [row] = db.insert([{path,size:12,modified:1}])
  const meta = {title:null,artist:null,album:null,duration:20,cover:null,bpm:100,tagBpm:100,musicalKey:null}
  const read = ()=>db.snapshot().tracks[0]
  assert.equal(db.update(row,meta).bpm,100)
  db.tempo(row.id,128)
  assert.equal(read().bpm,128)
  assert.equal(read().tagBpm,100)
  assert.equal(read().userBpm,null)
  db.grid(row.id,64)
  db.tempo(row.id,128)
  assert.equal(read().bpm,64)
  const [changed] = db.insert([{path,size:13,modified:2}])
  assert.equal(changed.tagBpm,null)
  assert.equal(changed.bpm,64)
})
