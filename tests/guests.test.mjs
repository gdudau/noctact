import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { DatabaseSync } from 'node:sqlite'
import { catalog } from '../apps/desktop/catalog.cjs'
import { save } from '../apps/desktop/m3u.cjs'
import { members, visitor } from '../packages/library/members.ts'

const scope = 'a'.repeat(64)
const key = id=>scope+':audio:'+id
const remote = (id,extra)=>({id:'jellyfin:s/'+id,noteKey:key(id),source:'jellyfin',name:'Piesa '+id,artist:'X',duration:200,file:{size:1},...extra})

function setup(t) {
  const folder = mkdtempSync(join(tmpdir(),'dga23-'))
  const filename = join(folder,'library.sqlite')
  const open = ()=>{
    const db = catalog(filename)
    t.after(()=>db.close())
    return db
  }
  t.after(()=>setImmediate(()=>rmSync(folder,{recursive:true,force:true})))
  const db = open()
  const local = db.insert(['a','b'].map(name=>({path:join(folder,name+'.mp3'),size:1,modified:1}))).map(row=>row.id)
  return {folder,filename,db,local,open}
}

test('un playlist amestecă piese locale și de pe servere, într-o singură ordine',t=>{
  const {db,local:[a,b],open} = setup(t)
  const mixed = members([{id:a},remote('1'),{id:b},remote('2',{bpm:128})])
  const [{id,tracks,guests}] = db.change({action:'create',name:'Set',...mixed})
  assert.deepEqual(tracks,[a,key(1),b,key(2)])
  assert.deepEqual(guests.map(item=>[item.key,item.source,item.name,item.bpm]),
    [[key(1),'jellyfin','Piesa 1',null],[key(2),'jellyfin','Piesa 2',128]])
  const order = [key(2),b,a,key(1)]
  assert.deepEqual(db.change({action:'order',id,tracks:order})[0].tracks,order)
  assert.throws(()=>db.change({action:'order',id,tracks:[key(2),b,a,key(3)]}))
  db.change({action:'add',id,...members([remote('1')])})
  assert.deepEqual(open().snapshot().lists[0].tracks,order)
  db.remove([b])
  assert.deepEqual(db.change({action:'remove',id,tracks:[key(1)]})[0].tracks,[key(2),a])
})

test('datele unei piese de pe server dispar odată cu ultimul playlist',t=>{
  const {db,filename} = setup(t)
  const [{id}] = db.change({action:'create',name:'Unu',...members([remote('1')])})
  db.change({action:'create',name:'Doi',...members([remote('1')])})
  const raw = new DatabaseSync(filename)
  t.after(()=>raw.close())
  const count = ()=>raw.prepare('SELECT count(*) n FROM guests').get().n
  db.change({action:'delete',id})
  assert.equal(count(),1)
  db.change({action:'delete',id:id+1})
  assert.equal(count(),0)
})

test('ce măsoară deck-ul rămâne în playlist și nu se pierde la o nouă adăugare',t=>{
  const {db} = setup(t)
  const [{id}] = db.change({action:'create',name:'Set',...members([remote('1')])})
  assert.equal(db.measure(key(1),{bpm:126.5,musicalKey:'8A'})[0].guests[0].musicalKey,'8A')
  db.change({action:'create',name:'Alt',...members([remote('1',{name:'Nume nou'})])})
  const [guest] = db.change({action:'rename',id,name:'Set 2'})[0].guests
  assert.deepEqual([guest.name,guest.bpm,guest.musicalKey],['Nume nou',126.5,'8A'])
  assert.equal(db.measure('altceva',{bpm:1})[0].guests.length,1)
})

test('identificatorii greșiți sunt refuzați fără urme',t=>{
  const {db} = setup(t)
  for (const tracks of [[key(9)],['jellyfin:s/1'],['99']])
    assert.throws(()=>db.change({action:'create',name:'Set',tracks}))
  for (const guest of [{key:'x',source:'jellyfin',name:'a'},{key:key(1),source:'../x',name:'a'}])
    assert.throws(()=>db.change({action:'create',name:'Set',tracks:[],guests:[guest]}),/Piesă/)
  assert.equal(db.snapshot().lists.length,0)
})

test('o bibliotecă din 0.22 își păstrează playlisturile și primește tonalități o dată',t=>{
  const {db,filename,local:[a,b],open} = setup(t)
  db.change({action:'create',name:'Set',tracks:[b,a]})
  const meta = {title:null,artist:null,album:null,duration:9,cover:null,bpm:120,musicalKey:null}
  db.update(db.snapshot().tracks[0],{...meta,musicalKey:'Am'})
  db.update(db.snapshot().tracks[1],meta)
  db.close()
  const old = new DatabaseSync(filename)
  old.exec('DROP INDEX guestMembers;ALTER TABLE members DROP COLUMN guest;DROP TABLE guests;ALTER TABLE tracks DROP COLUMN measuredKey;ALTER TABLE tracks DROP COLUMN userKey')
  old.close()
  const next = open(), {tracks,lists} = next.snapshot()
  assert.deepEqual(lists[0].tracks,[b,a])
  assert.deepEqual(tracks.map(track=>track.indexed),[1,0])
  assert.equal(next.update(tracks[1],{...meta,measuredKey:'5A'}).musicalKey,'5A')
  next.key(a,'9A')
  next.key(b,'6A')
  assert.deepEqual(next.snapshot().tracks.map(track=>[track.musicalKey,track.heard]),[['Am',0],['6A',1]])
  assert.equal(next.update(tracks[1],{...meta,measuredKey:'5A'}).musicalKey,'6A')
})

test('exportul M3U spune câte piese de pe servere a lăsat afară',async t=>{
  const {db,folder,local:[a]} = setup(t)
  const [{id}] = db.change({action:'create',name:'Set',...members([remote('1'),{id:a}])})
  const file = join(folder,'Set.m3u8')
  assert.deepEqual(await save(db,id,file),{name:'Set.m3u8',count:1,away:1})
  assert.ok(!readFileSync(file,'utf8').includes('audio:'))
})

test('o piesă negăsită rămâne vizibilă și inactivă, cu ce se știa despre ea',()=>{
  const {guests:[guest]} = members([remote('1',{bpm:120,musicalKey:'8A'})])
  for (const [answer,away] of [['gone','gone'],['offline','offline'],[undefined,'busy']]) {
    const row = visitor(guest,answer)
    assert.deepEqual([row.missing,row.away,row.name,row.bpm,row.url],[true,away,'Piesa 1',120,undefined])
    assert.deepEqual(members([row]).tracks,[key(1)])
  }
  const found = visitor(guest,remote('1',{url:'deckmedia://jellyfin/s/1'}))
  assert.deepEqual([found.missing,found.url,found.bpm,found.musicalKey],[undefined,'deckmedia://jellyfin/s/1',120,'8A'])
})

test('tonalitatea aleasă trece înaintea etichetei și rezistă la reindexare și repornire',t=>{
  const {db,folder,local:[a],open} = setup(t)
  const meta = {title:null,artist:null,album:null,duration:9,cover:null,bpm:120,musicalKey:'Am'}
  const read = data=>data.snapshot().tracks[0]
  db.update(read(db),meta)
  db.chooseKey(a,'Em')
  assert.deepEqual([read(db).musicalKey,read(db).autoKey,read(db).userKey],['9A','Am','9A'])
  assert.equal(db.tracks()[0].key,'9A')
  const [changed] = db.insert([{path:join(folder,'a.mp3'),size:7,modified:9}])
  assert.equal(db.update(changed,{...meta,musicalKey:null,measuredKey:'3B'}).musicalKey,'9A')
  assert.equal(read(open()).musicalKey,'9A')
  assert.throws(()=>db.chooseKey(a,'techno'),/Tonalitate/)
  db.chooseKey(a,null)
  assert.deepEqual([read(db).musicalKey,read(db).heard],['3B',1])
})

test('alegerea pentru o piesă de pe server rămâne în playlist, separat de ce s-a măsurat',t=>{
  const {db} = setup(t)
  db.change({action:'create',name:'Set',...members([remote('1',{musicalKey:'8A',autoKey:'8A'})])})
  const [guest] = db.guestKey(key(1),'5B')[0].guests
  assert.deepEqual([guest.musicalKey,guest.userKey],['8A','5B'])
  const row = visitor(guest,remote('1'))
  assert.deepEqual([row.musicalKey,row.autoKey,row.userKey],['5B','8A','5B'])
  assert.deepEqual(members([row]).guests[0],{...guest})
  assert.equal(db.measure(key(1),{musicalKey:'9A'})[0].guests[0].userKey,'5B')
  const [back] = db.guestKey(key(1),null)[0].guests
  assert.equal(visitor(back,'offline').musicalKey,'9A')
})
