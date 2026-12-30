import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { catalog } from '../apps/desktop/catalog.cjs'
import { load, save } from '../apps/desktop/m3u.cjs'
import { decode, find, format, parse } from '../apps/desktop/m3uText.cjs'
import { info } from '../apps/desktop/locate.cjs'
import { arrange, span } from '../packages/library/collection.ts'

function setup(t) {
  const folder = mkdtempSync(join(tmpdir(),'dga15-'))
  const db = catalog(join(folder,'library.sqlite'))
  t.after(()=>{
    db.close()
    rmSync(folder,{recursive:true,force:true})
  })
  mkdirSync(join(folder,'muzică'))
  const paths = ['a.mp3','b.flac','#c.mp3'].map(name=>join(folder,'muzică',name))
  paths.forEach((path,i)=>writeFileSync(path,'x'.repeat(i+1)))
  return {folder,db,paths}
}
const entry = path=>({path,size:1,modified:1})

test('ordinea unui playlist se schimbă doar cu aceleași piese și rezistă la repornire',t=>{
  const {db,folder,paths} = setup(t)
  const [a,b,c] = db.insert(paths.map(entry)).map(row=>row.id)
  const [{id}] = db.change({action:'create',name:'Set',tracks:[a,b,c]})
  const other = db.change({action:'create',name:'Alt set',tracks:[b]})[1].id
  assert.deepEqual(db.change({action:'order',id,tracks:[c,a,b]})[0].tracks,[c,a,b])
  for (const tracks of [[a,b],[a,b,b],[a,b,'99'],[a,b,c,c]])
    assert.throws(()=>db.change({action:'order',id,tracks}))
  db.change({action:'add',id:other,tracks:[a,b,c]})
  const again = catalog(join(folder,'library.sqlite'))
  t.after(()=>again.close())
  assert.deepEqual(again.snapshot().lists.map(list=>list.tracks),[[c,a,b],[b,a,c]])
  assert.deepEqual(db.change({action:'remove',id,tracks:[a,c]})[0].tracks,[b])
})

test('un playlist cu nume ocupat nu se creează pe jumătate',t=>{
  const {db,paths} = setup(t)
  const [{id}] = db.insert([entry(paths[0])])
  db.change({action:'create',name:'Set'})
  assert.throws(()=>db.change({action:'create',name:'set',tracks:[id]}))
  assert.throws(()=>db.change({action:'create',name:'Nou',tracks:['99']}))
  assert.equal(db.snapshot().lists.length,1)
})

test('grupul se mută împreună și intervalul merge în ambele sensuri',()=>{
  const ids = ['a','b','c','d','e']
  assert.deepEqual(arrange(ids,new Set(['a','c']),'d',true),['b','d','a','c','e'])
  assert.deepEqual(arrange(ids,new Set(['d','e']),'a',false),['d','e','a','b','c'])
  assert.deepEqual(arrange(ids,new Set(['b','c']),'b',true),ids)
  const tracks = ids.map(id=>({id}))
  assert.deepEqual(span(tracks,'d','b'),['b','c','d'])
  assert.deepEqual(span(tracks,'lipsă','b'),['b'])
})

test('exportul și importul M3U păstrează piesele și ordinea',async t=>{
  const {db,folder,paths} = setup(t)
  const [a,b,c] = db.insert(paths.map(entry)).map(row=>row.id)
  const [{id}] = db.change({action:'create',name:'Set',tracks:[c,a,b]})
  const file = join(folder,'Set.m3u8')
  assert.deepEqual(await save(db,id,file),{name:'Set.m3u8',count:3,away:0})
  const text = readFileSync(file,'utf8')
  assert.ok(text.startsWith('#EXTM3U\n#EXTINF:-1,#c\nmuzică/#c.mp3\n'))
  assert.ok(!text.includes(folder))
  const result = await load(db,file)
  assert.equal(result.name,'Set (2)')
  assert.equal(result.missed,0)
  assert.deepEqual(result.lists[1].tracks,[c,a,b])
  await assert.rejects(save(db,99,file))
})

test('exportul protejează căile speciale și titlurile pe mai multe linii',()=>{
  const text = format([{path:'/set/#1.mp3',title:'A\nB',artist:'DJ',duration:61.4},
    {path:'/altundeva/x.mp3',title:'X'}],'/set/lista.m3u8')
  assert.equal(text,'#EXTM3U\n#EXTINF:61,DJ - A B\n./#1.mp3\n#EXTINF:-1,X\n/altundeva/x.mp3\n')
  assert.deepEqual(parse(text),['./#1.mp3','/altundeva/x.mp3'])
})

test('importul acceptă variante vechi și nu contactează adrese din rețea',async t=>{
  const {folder,paths} = setup(t)
  assert.equal(decode(Buffer.from([0x63,0xe9])),'cé')
  assert.deepEqual(parse('\uFEFF#EXTM3U\r\n a.mp3 \r\n\r\nb.mp3'),['a.mp3','b.mp3'])
  const gone = {path:join(folder,'disc','offline.mp3'),size:7,modified:8}
  const {found,lost} = await find(['muzică\\a.mp3',pathToFileURL(paths[1]).href,'D:\\Muzica\\#c.mp3',gone.path,
    'https://example.test/x.mp3','//server/share/y.mp3','lipsă.mp3'],folder,[{path:paths[2]},gone],info)
  assert.deepEqual(found.map(item=>item.path),[paths[0],paths[1],paths[2],gone.path])
  assert.equal(lost,3)
})

test('un M3U fără piese găsite nu creează playlist',async t=>{
  const {db,folder} = setup(t)
  const file = join(folder,'gol.m3u')
  writeFileSync(file,'#EXTM3U\nlipsă.mp3\nnotițe.txt\n')
  writeFileSync(join(folder,'notițe.txt'),'x')
  assert.deepEqual(await load(db,file),{rows:[],missed:2})
  assert.equal(db.snapshot().lists.length,0)
})
