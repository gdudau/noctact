import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import url from 'node:url'
import { catalog } from '../apps/desktop/catalog.cjs'
import { find } from '../apps/desktop/m3uText.cjs'
import { listen } from '../packages/android/host.ts'
import { createLists } from '../packages/android/lists.ts'
import { relative, resolve, win32 } from '../packages/android/path.ts'
import { fileURLToPath } from '../packages/android/url.ts'

const memory = (saved = new Map())=>({getItem:key=>saved.get(key)??null,setItem:(key,value)=>saved.set(key,value),removeItem:key=>saved.delete(key)})
const root = '/storage/emulated/0/'
const song = name=>({path:root+'Music/'+name,size:9,modified:5})

// Fereastra Android, imitată: întoarce fișierul ales sau nimic.
function device(music,chosen,late=null) {
  const saved = [], names = []
  listen(()=>{})
  const answer = (id,value)=>queueMicrotask(()=>globalThis.noctactAnswer(id,{value}))
  globalThis.noctactHost = {music:id=>answer(id,music)}
  globalThis.noctactLists = {
    open:id=>answer(id,chosen && {name:chosen.name,path:chosen.path,data:Buffer.from(chosen.text).toString('base64')}),
    create(id,name) {
      names.push(name)
      answer(id,chosen && {name,path:chosen.path})
    },
    late:id=>answer(id,late),
    save(id,text) {
      saved.push(text)
      answer(id,true)
    }
  }
  return {saved,names}
}

test('un playlist de pe calculator își găsește piesele pe Android',async()=>{
  const db = catalog(':memory:'), indexed = []
  const music = [song('Set/unu.mp3'),song('Set/doi.mp3'),song('A/intro.mp3'),song('B/intro.mp3'),song('Piesă nouă.flac')]
  db.insert([music[0]])
  const lines = ['#EXTM3U','Set/unu.mp3','D:\\Muzica\\Set\\doi.mp3','/home/dj/B/intro.mp3','file:///home/dj/Pies%C4%83%20nou%C4%83.flac',
    'https://example.test/unu.mp4','lipsă.mp3']
  device(music,{name:'Vineri.m3u8',path:root+'Music/Vineri.m3u8',text:lines.join('\r\n')})
  const result = await createLists(db,rows=>indexed.push(...rows),memory()).importList()
  assert.deepEqual([result.name,result.missed,indexed.length],['Vineri',2,4])
  assert.deepEqual(result.lists[0].tracks.map(id=>db.path(id)),[music[0],music[1],music[3],music[4]].map(file=>file.path))
})

test('fără permisiune se găsesc piesele din bibliotecă, iar renunțarea nu schimbă nimic',async()=>{
  const db = catalog(':memory:')
  db.insert([song('unu.mp3')])
  device(null,{name:'a.m3u',path:null,text:'unu.mp3\ndoi.mp3'})
  assert.equal((await createLists(db,()=>{},memory()).importList()).missed,1)
  device([],null)
  const lists = createLists(db,()=>assert.fail(),memory())
  assert.equal(await lists.importList(),null)
  assert.equal(await lists.exportList(db.snapshot().lists[0].id),null)
  assert.equal(db.snapshot().lists.length,1)
  await assert.rejects(lists.exportList(99))
})

test('exportul de pe Android scrie căi scurte lângă muzică și întregi în alt loc',async()=>{
  const db = catalog(':memory:')
  const ids = db.insert([song('Set/#1.mp3'),song('unu.mp3')]).map(row=>row.id)
  const [{id}] = db.change({action:'create',name:'Vineri: A/B',tracks:ids})
  for (const [place,lines] of [['Music/x.m3u8',['Set/#1.mp3','unu.mp3']],['Music/Set/x.m3u8',['./#1.mp3',root+'Music/unu.mp3']],
    [null,[root+'Music/Set/#1.mp3',root+'Music/unu.mp3']]]) {
    const {saved,names} = device([],{path:place && root+place})
    assert.deepEqual(await createLists(db,()=>{},memory()).exportList(id),{name:'Vineri- A-B.m3u8',count:2,away:0})
    assert.deepEqual(names,['Vineri- A-B.m3u8'])
    assert.deepEqual(saved[0].split('\n').filter(line=>line && !/^#E/.test(line)),lines)
  }
})

test('fișierul ales cât aplicația era închisă este folosit la pornire, o singură dată',async()=>{
  const db = catalog(':memory:'), store = memory()
  const [{id:track}] = db.insert([song('unu.mp3')]), [{id}] = db.change({action:'create',name:'Vineri',tracks:[track]})
  const place = {name:'Set.m3u8',path:root+'Music/Set.m3u8'}
  device([],null,{...place,data:Buffer.from('unu.mp3').toString('base64')})
  await createLists(db,()=>{},store).resume()
  assert.deepEqual(db.snapshot().lists.map(list=>list.name).sort(),['Set','Vineri'])
  const {saved} = device([],null,place)
  await createLists(db,()=>{},store).resume()
  assert.equal(saved.length,0)
  store.setItem('noctact.list',String(id))
  await createLists(db,()=>{},store).resume()
  await createLists(db,()=>{},store).resume()
  assert.deepEqual([saved.length,saved[0].split('\n')[2]],[1,'unu.mp3'])
  store.setItem('noctact.list','99')
  await createLists(db,()=>{},store).resume()
})

test('două piese cu același nume se deosebesc după dosare, iar la egalitate nu se ghicește',async()=>{
  const library = [song('A/01.mp3'),song('B/01.mp3')]
  const look = line=>find([line],'/altundeva',library,()=>Promise.reject(Error())).then(({found})=>found[0]?.path)
  assert.equal(await look('E:\\DJ\\b\\01.mp3'),library[1].path)
  assert.equal(await look('01.mp3'),undefined)
  assert.equal(await look('C/01.mp3'),undefined)
})

test('căile și adresele de fișiere se citesc pe Android ca pe Linux',()=>{
  for (const [folder,file] of [['/a/b','/a/b/c.mp3'],['/a/b','/a/x/c.mp3'],['/a','/a'],['/','/a/b'],['/a/b','/a/bc/d']])
    assert.equal(relative(folder,file),path.posix.relative(folder,file))
  for (const file of ['c.mp3','../c.mp3','/x/y.mp3','./#1.mp3']) assert.equal(resolve('/a/b',file),path.posix.resolve('/a/b',file))
  for (const file of ['D:\\a\\b.mp3','a/b.mp3','\\a','b.mp3']) assert.deepEqual([win32.basename(file),win32.isAbsolute(file)],
    [path.win32.basename(file),path.win32.isAbsolute(file)])
  const address = 'file:///a/Pies%C4%83%20nou%C4%83.mp3'
  assert.equal(fileURLToPath(address),url.fileURLToPath(address))
  assert.throws(()=>fileURLToPath('https://a.b/c'))
})
