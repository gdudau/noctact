import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { DatabaseSync } from 'node:sqlite'
import { catalog } from '../apps/desktop/catalog.cjs'
import { matcher, readRules } from '../packages/library/rules.mjs'
import { filled, pool } from '../packages/library/smart.ts'
import { sorted } from '../packages/library/order.ts'

const day = 86400000, now = 100*day
const remote = 'a'.repeat(64)+':audio:1'
const guest = {key:remote,source:'jellyfin',name:'Departe',artist:'X',album:null,duration:200,bpm:128,musicalKey:'8A',userKey:null}
const rules = (...items)=>({all:true,items:items.map(([field,op,value])=>({field,op,value}))})

function setup(t) {
  const folder = mkdtempSync(join(tmpdir(),'dga28-'))
  const filename = join(folder,'library.sqlite')
  const open = ()=>{
    const db = catalog(filename)
    t.after(()=>db.close())
    return db
  }
  t.after(()=>setImmediate(()=>rmSync(folder,{recursive:true,force:true})))
  const db = open()
  const insert = modified=>db.insert(['a','b'].map(name=>({path:join(folder,name+'.mp3'),size:1,modified}))).map(row=>row.id)
  return {db,open,filename,insert,ids:insert(1)}
}

test('ratingul rămâne după repornire și după schimbarea fișierului, local și de pe server',t=>{
  const {db,open,insert,ids:[a,b]} = setup(t)
  db.change({action:'create',name:'Set',tracks:[remote],guests:[guest]})
  assert.equal(db.rate([a,b,remote],4)[0].guests[0].rating,4)
  insert(2)
  // The same track added again without a rating keeps the one it has.
  db.change({action:'create',name:'Alt',tracks:[remote],guests:[guest]})
  const next = open().snapshot()
  assert.deepEqual(next.tracks.map(track=>track.rating),[4,4])
  assert.equal(next.lists[1].guests[0].rating,4)
  db.rate([a],null)
  assert.equal(db.snapshot().tracks[0].rating,null)
  for (const value of [0,6,2.5,'3']) assert.throws(()=>db.rate([a],value))
})

test('sortarea după rating lasă la sfârșit piesele fără rating',()=>{
  const tracks = [null,2,5].map((rating,i)=>({id:String(i),name:'x',rating,file:{size:1}}))
  assert.deepEqual(sorted(tracks,{field:'rating',desc:true}).map(track=>track.rating),[5,2,null])
})

test('regulile greșite sunt refuzate',()=>{
  assert.ok(readRules(rules(['rating','min',4])))
  for (const data of [null,{},rules(),rules(['rating','min','4']),rules(['rating','has',4]),rules(['path','has','x']),
    rules(['title','has',' ']),rules(['key','fits','Z']),rules(['tag','with',8]),rules(['constructor','min',1]),rules(['bpm','min',NaN]),
    rules(...Array(21).fill(['rating','min',1]))]) assert.equal(readRules(data),undefined)
})

test('fiecare criteriu alege piesele potrivite',()=>{
  const track = {id:'1',name:'Noapte Bună',filename:'x',artist:'Ana',folder:'/muzica/house',rating:4,tags:5,bpm:128.04,duration:300,musicalKey:'8A'}
  const plays = new Map([['1',{count:3,last:now-5*day}]])
  const test = (items,all=true,item=track)=>matcher({...rules(...items),all},plays,now)(item,item.id)
  for (const item of [['rating','min',4],['bpm','min',128],['bpm','max',128],['key','fits','9A'],['duration','max',5],['plays','min',3],
    ['played','within',7],['played','before',3],['title','has','noapte'],['artist','not','ion'],['folder','has','House'],['tag','with',2],['tag','without',1]]) assert.ok(test([item]),item.join())
  for (const item of [['rating','min',5],['key','fits','3A'],['plays','max',2],['played','within',3],['artist','has','ion'],['album','has','a'],['tag','with',1]]) assert.ok(!test([item]),item.join())
  assert.ok(!test([['rating','min',4],['artist','has','ion']]))
  assert.ok(test([['rating','min',4],['artist','has','ion']],false))
  const bare = {id:'2',name:'Goală'}
  assert.ok(!test([['bpm','max',200]],true,bare) && !test([['duration','max',9]],true,bare))
  assert.ok(test([['rating','max',0]],true,bare) && test([['played','before',30]],true,bare) && test([['album','not','x']],true,bare))
})

test('playlistul inteligent păstrează regulile și găsește singur piesele, inclusiv de pe servere',t=>{
  const {db,open,filename,ids:[a,b]} = setup(t)
  db.change({action:'create',name:'Set',tracks:[remote],guests:[guest]})
  const id = db.change({action:'create',name:'Bune',rules:rules(['rating','min',4])}).at(-1).id
  const found = ()=>{
    const {lists,tracks} = open().snapshot()
    return filled(lists,pool(lists,tracks,[],now)).find(list=>list.id===id)
  }
  assert.deepEqual(found().tracks,[])
  db.rate([b,remote],5)
  assert.deepEqual(found().tracks,[b,remote])
  assert.deepEqual(found().guests.map(item=>item.name),['Departe'])
  db.change({action:'rules',id,name:'Slabe',rules:rules(['rating','max',3])})
  assert.equal(found().name,'Slabe')
  assert.deepEqual(found().tracks,[a])
  for (const action of ['add','remove','order']) assert.throws(()=>db.change({action,id,tracks:[a]}))
  assert.throws(()=>db.change({action:'create',name:'Greșit',rules:rules()}))
  assert.ok(!db.snapshot().lists.some(list=>list.name==='Greșit'))
  // Damaged rules select nothing and leave the library readable.
  const raw = new DatabaseSync(filename)
  raw.prepare('UPDATE playlists SET rules=? WHERE id=?').run('{',id)
  raw.close()
  assert.deepEqual(found().rules,{all:true,items:[]})
})

test('etichetele se schimbă una câte una și rămân după repornire',t=>{
  const {db,open,insert,ids:[a,b]} = setup(t)
  db.change({action:'create',name:'Set',tracks:[remote],guests:[guest]})
  db.tag([a,remote],0,true)
  assert.equal(db.tag([a,b,remote],7,true)[0].guests[0].tags,129)
  db.tag([a],0,false)
  db.nameTag(7,' Vocal ')
  insert(2)
  const next = open().snapshot()
  assert.deepEqual(next.tracks.map(track=>track.tags),[128,128])
  assert.equal(next.lists[0].guests[0].tags,129)
  assert.equal(next.tagNames[7],'Vocal')
  db.nameTag(7,'')
  assert.equal(db.snapshot().tagNames[7],'')
  for (const slot of [-1,8,.5]) assert.throws(()=>db.tag([a],slot,true))
  assert.throws(()=>db.nameTag(1,'x'.repeat(41)))
})
