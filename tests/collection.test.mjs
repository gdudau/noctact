import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { catalog } from '../apps/desktop/catalog.cjs'
import { parse } from '../apps/desktop/rekordbox.cjs'
import { moved, root, whole } from '../packages/library/moved.mjs'

const { load, save } = createRequire(import.meta.url)('../apps/desktop/collection.cjs')

function open(t,name='library') {
  const folder = mkdtempSync(join(tmpdir(),'colectie-'))
  const db = catalog(join(folder,name+'.sqlite'))
  t.after(()=>{
    db.close()
    rmSync(folder,{recursive:true,force:true})
  })
  return {db,folder}
}

test('directorul muzicii se înlocuiește cu cel de pe celălalt calculator',()=>{
  assert.equal(root(['/home/dj/Muzică/House','/home/dj/Muzică/Techno/A',null]),'/home/dj/Muzică')
  assert.equal(root(['/home/a','/media/b']),'/')
  assert.equal(root([]),'')
  assert.equal(moved('/home/dj/Muzică/a.mp3','/home/dj/Muzică/','D:\\Music\\'),'D:/Music/a.mp3')
  assert.equal(moved('/home/dj/Muzică2/a.mp3','/home/dj/Muzică','D:\\Music'),'/home/dj/Muzică2/a.mp3')
  assert.equal(moved('/media/a.mp3','/','/Volumes/Disc'),'/Volumes/Disc/media/a.mp3')
  assert.equal(moved('C:\\Muzica\\a.mp3','',''),'C:/Muzica/a.mp3')
  assert.deepEqual(['D:\\Music','d:','/Users/x','Music','D'].map(whole),[true,true,true,false,false])
})

test('ce se exportă pentru Rekordbox se citește înapoi la fel',async t=>{
  const {db,folder} = open(t)
  const names = ['A & B "live" <1>.mp3','ș% #2.flac','c.ogg']
  const paths = names.map((name,i)=>{
    writeFileSync(join(folder,name),'x'.repeat(i+1))
    return join(folder,name)
  })
  const [a,b,c] = db.insert(paths.map((path,i)=>({path,size:i+1,modified:1}))).map(({id})=>id)
  db.grid(a,125.37,.2,.2+60/125.37)
  db.cue(a,0,12.345)
  db.cue(a,7,60)
  db.rate([a],4)
  db.tag([a],5,true)
  db.tag([a],7,true)
  db.chooseKey(a,'8A')
  const file = join(folder,'export.xml')
  const lists = [{name:'Club / Vineri & co',tracks:[b,c,a]},{name:'Club / Marți',tracks:[a]},{name:'Doar OGG',tracks:[c]}]
  assert.deepEqual(await save(db,file,{lists,all:true,from:'',to:''}),{name:'export.xml',count:2,made:2,refused:1})
  const text = readFileSync(file,'utf8')
  assert.equal(text.match(/Name="Club"/g).length,1)
  assert.match(text,/Battito="4"/)
  assert.match(text,/Colour="0x0000FF"/)

  const {db:other} = open(t,'other')
  const {rows,lists:next,cues} = await load(other,file,()=>assert.fail())
  assert.deepEqual(rows.map(({name})=>name),names.slice(0,2).map(name=>name.replace(/\.\w+$/,'')))
  const [{userBpm,userOffset,userBar,rating,tags,userKey},plain] = rows
  assert.deepEqual([userBpm,rating,tags,userKey],[125.37,4,32,'8A'])
  assert.ok(Math.abs(userOffset-.2)<.001 && Math.abs(userBar-.2-60/125.37)<.001)
  assert.deepEqual([plain.userBpm,plain.rating,plain.tags],[null,null,null])
  assert.deepEqual(cues.map(({slot,position})=>[slot,position]),[[0,12.345],[7,60]])
  assert.deepEqual(next.map(({name,tracks})=>[name,tracks]),[['Club / Vineri & co',[rows[1].id,rows[0].id]],['Club / Marți',[rows[0].id]]])

  // One playlist brings only its own tracks, with the paths of the other computer.
  const one = await save(db,file,{lists:[{name:'Set',tracks:[b,'f'.repeat(64)+':audio:1']}],all:false,from:folder,to:'D:\\Music'})
  assert.deepEqual([one.count,one.made],[1,1])
  const {tracks} = await parse(readFileSync(file,'utf8'))
  assert.deepEqual(tracks.map(({path})=>path),['D:/Music/ș% #2.flac'])
})
