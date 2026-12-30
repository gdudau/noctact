import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../apps/desktop/catalog.cjs'
import { createEar, createHearing } from '../packages/android/ear.ts'
import { energy } from '../packages/audio/energy.mjs'
import { estimate, rate } from '../packages/audio/estimate.mjs'

const song = (name,size=1)=>({path:'/Music/'+name+'.mp3',size,modified:5})
const tags = {title:null,artist:null,album:null,duration:200,cover:null}
function library(...names) {
  const db = catalog(':memory:')
  return {db,rows:db.insert(names.map(name=>song(name))).map(row=>db.update(row,tags))}
}
function stage(db,hear,wait) {
  const news = []
  return {news,ear:createEar({db,hear,send:data=>news.push(data),wait})}
}

test('piesele neascultate sunt ascultate o singură dată',async()=>{
  const {db,rows:[one,two,three]} = library('unu','doi','trei')
  db.tempo(two.id,100)
  db.key(two.id,'8A')
  const asked = []
  const {ear,news} = stage(db,async id=>{
    asked.push(id)
    return id===one.id ? {bpm:124,key:'5A',energy:6.4} : {bpm:null,key:null}
  })
  await Promise.all([ear.start(),ear.start()])
  // A doua are deja BPM și tonalitate, care rămân, dar îi lipsea energia. A treia nu are ritm și nu mai este încercată.
  assert.deepEqual(asked,[one.id,two.id,three.id])
  assert.deepEqual([db.row(two.id).bpm,db.row(two.id).musicalKey],[100,'8A'])
  assert.equal(db.row(one.id).energy,6.4)
  assert.deepEqual([db.row(one.id).bpm,db.row(one.id).musicalKey],[124,'5A'])
  assert.deepEqual([news.at(-1).remaining,news.at(-1).listening],[0,true])
  assert.ok(news.flatMap(({rows})=>rows).some(row=>row.id===one.id && row.bpm===124))
  await ear.start()
  assert.equal(asked.length,3)
  // Un fișier schimbat este citit și ascultat din nou.
  const [again] = db.insert([song('unu',9)])
  assert.deepEqual([again.indexed,again.bpm],[0,null])
})

test('valorile alese de utilizator sau măsurate pe deck rămân, iar o piesă schimbată între timp nu primește rezultatul vechi',async()=>{
  const {db,rows:[one,two]} = library('unu','doi')
  const {ear} = stage(db,async id=>{
    if (id===one.id) db.tempo(id,99)
    else db.insert([song('doi',9)])
    return {bpm:124,key:'5A'}
  })
  await ear.start()
  assert.equal(db.row(one.id).bpm,99)
  assert.deepEqual([db.row(two.id).bpm,db.row(two.id).indexed],[null,0])
})

test('un fișier care nu se deschide nu oprește restul și se reîncearcă la pornirea următoare',async()=>{
  const {db,rows:[one,two]} = library('unu','doi')
  const {ear} = stage(db,async id=>{
    if (id===one.id) throw Error('card')
    return {bpm:90,key:null}
  })
  await ear.start()
  assert.equal(db.row(two.id).bpm,90)
  assert.deepEqual(db.unheard(),[one.id])
})

test('în timpul redării analiza face pauze',async()=>{
  const {db} = library('unu','doi'), waits = []
  const {ear} = stage(db,async()=>{
    await new Promise(done=>setTimeout(done,20))
    return {bpm:90,key:null}
  },async time=>{waits.push(time)})
  ear.playing(true)
  await ear.start()
  assert.equal(waits.length,2)
  assert.ok(waits.every(time=>time>=50))
})

test('analiza oprită păstrează piesa curentă și continuă de acolo',async()=>{
  const {db,rows} = library('unu','doi','trei'), asked = []
  const {ear,news} = stage(db,async id=>{
    asked.push(id)
    if (asked.length===1) ear.stop()
    return {bpm:120,key:null,energy:5}
  })
  await ear.start()
  assert.deepEqual([asked.length,news.at(-1).remaining],[1,0])
  assert.equal(db.unheard().length,2)
  await ear.start()
  assert.deepEqual(asked,rows.map(({id})=>id))
})

test('energia aleasă rămâne peste estimare, iar un tempo inventat dispare',()=>{
  const {db,rows:[row]} = library('unu')
  db.heard(row,{bpm:152,key:null,energy:3.2})
  db.chooseEnergy(row.id,8)
  const facts = ({energy,userEnergy,autoEnergy,bpm})=>[energy,userEnergy,autoEnergy,bpm]
  assert.deepEqual(facts(db.row(row.id)),[8,8,3.2,152])
  db.heard(db.row(row.id),{bpm:null,key:null,energy:3})
  assert.deepEqual(facts(db.row(row.id)),[8,8,3,null])
  db.chooseEnergy(row.id,null)
  assert.equal(db.row(row.id).energy,3)
  for (const wrong of [0,11,5.5,'7']) assert.throws(()=>db.chooseEnergy(row.id,wrong))
  // A deck that hears no beat in the whole track also clears the older guess. A tag stays.
  db.tempo(row.id,151)
  db.tempo(row.id,null)
  assert.equal(db.row(row.id).bpm,null)
  const tagged = db.update(db.insert([song('doi')])[0],{...tags,bpm:128,tagBpm:128})
  db.heard(tagged,{bpm:null,key:null})
  db.tempo(tagged.id,null)
  assert.equal(db.row(tagged.id).bpm,128)
  // Another content of the file loses the estimate and keeps the choice.
  db.chooseEnergy(row.id,4)
  const [again] = db.insert([song('unu',9)])
  assert.deepEqual([again.energy,again.autoEnergy],[4,null])
})

test('energia nu depinde de volum și crește cu ritmul din mijlocul spectrului',()=>{
  let seed = 3
  const noise = ()=>(seed = seed*16807%2147483647)/1073741823.5-1
  // Short bright hits over a low tone: per second, and how loud they are.
  const sound = (hits,volume)=>Int16Array.from({length:rate*20},(_,i)=>
    volume*(6000*Math.sin(i*.05)+(hits ? 9000*Math.exp(-(i%(rate/hits))/300)*noise() : 0)))
  const [calm,lively] = [0,6].map(hits=>energy(sound(hits,1),rate))
  assert.ok(calm<=3 && lively>calm+2,calm+' '+lively)
  assert.ok(Math.abs(energy(sound(6,.3),rate)-lively)<.8)
  assert.equal(energy(new Int16Array(rate*20),rate),null)
})

test('un fir de analiză stricat este înlocuit',async()=>{
  const made = []
  const hear = createHearing(()=>{
    const worker = {postMessage:data=>{worker.last = data},terminate() {worker.ended = true}}
    made.push(worker)
    return worker
  })
  const first = hear('7')
  assert.ok(made[0].last.address.endsWith('/media/heard/7'))
  made[0].onerror()
  await assert.rejects(first)
  assert.ok(made[0].ended)
  const second = hear('8')
  made[1].onmessage({data:{id:'8',facts:{bpm:120,key:null}}})
  assert.equal((await second).bpm,120)
})

test('estimarea pentru listă găsește tempoul din 90 de secunde',()=>{
  const samples = new Int16Array(rate*90), beat = rate*60/128
  for (let at=0;at<samples.length;at+=beat)
    for (let i=0;i<900;i++) samples[Math.round(at)+i] = 24000*Math.exp(-i/200)*Math.sin(i*.04)
  assert.ok(Math.abs(estimate(samples).bpm-128)<.2)
  assert.deepEqual(estimate(new Int16Array(rate*20)),{bpm:null,key:null,energy:null})
})

test('la închiderea aplicației analiza nu mai citește biblioteca',async()=>{
  const {db,rows:[one]} = library('unu','doi')
  const {ear,news} = stage(db,async id=>{
    if (id!==one.id) {
      ear.close()
      db.close()
    }
    return {bpm:124,key:'5A',energy:6}
  })
  await ear.start()
  assert.ok(news.every(({remaining})=>remaining>0))
})
