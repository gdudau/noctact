import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog } from '../apps/desktop/catalog.cjs'
import { createSurvey } from '../apps/desktop/survey.cjs'

const scope = 'a'.repeat(64), other = 'b'.repeat(64)
const key = (id,home=scope)=>home+':audio:'+id
const item = id=>({id:'s/'+id,noteKey:key(id),name:'Piesa '+id,artist:'X',album:'',duration:200})

function stage(amount,hear,extra) {
  const db = catalog(':memory:'), news = [], asked = []
  const items = Array.from({length:amount},(_,i)=>item(i))
  const survey = createSurvey({db,send:data=>news.push(data),accounts:()=>[{id:'jellyfin',scope}],
    list:async(_id,offset)=>({total:amount,tracks:items.slice(offset,offset+100)}),
    hear:async(id,track)=>{
      asked.push(track.noteKey)
      return hear ? hear(track,survey) : {bpm:124,key:'8A',energy:6}
    },...extra})
  return {db,news,asked,survey}
}

test('tot catalogul serverului este ascultat o singură dată, nu doar prima pagină',async()=>{
  const {db,news,asked,survey} = stage(230)
  await survey.start()
  assert.equal(asked.length,230)
  assert.equal(db.distant(scope).length,230)
  assert.deepEqual([news.at(-1).done,news.at(-1).total,news.at(-1).active],[230,230,false])
  assert.equal(news.flatMap(({rows})=>rows).length,230)
  await survey.start()
  assert.equal(asked.length,230)
  assert.deepEqual(db.distant(other),[])
})

test('oprită, analiza continuă de unde a rămas',async()=>{
  let left = 5
  const {db,asked,survey} = stage(20,(_,self)=>{
    if (!--left) self.stop()
    return {bpm:124,key:'8A',energy:6}
  })
  await survey.start()
  assert.equal(db.distant(scope).length,4)
  await survey.start()
  assert.equal(db.distant(scope).length,20)
  assert.equal(asked.length,21)
})

test('un fișier stricat nu se mai încearcă, dar un server căzut da',async()=>{
  const broken = stage(3,({noteKey})=>{
    if (noteKey===key(1)) throw Error('decode')
    return {bpm:null,key:null}
  })
  await broken.survey.start()
  await broken.survey.start()
  assert.equal(broken.asked.length,3)
  const gone = stage(50,()=>{throw Object.assign(Error('server'),{code:'SERVER'})})
  await gone.survey.start()
  assert.equal(gone.asked.length,5)
  assert.deepEqual(gone.db.distant(scope),[])
})

test('ce a auzit deck-ul și ce a ales utilizatorul rămân înaintea analizei din fundal',async()=>{
  const {db,survey} = stage(2)
  const guest = {...item(0),key:key(0),source:'jellyfin'}
  db.measure(key(0),{bpm:99.5,musicalKey:'3B'},guest)
  db.guestKey(key(0),'Em')
  await survey.start()
  const [row] = db.distant(scope)
  assert.deepEqual([row.bpm,row.musicalKey,row.userKey,row.energy],[99.5,'3B','9A',6])
  db.measure('altceva',{bpm:1},{...guest,key:'altceva'})
  assert.equal(db.distant(scope).length,2)
})
