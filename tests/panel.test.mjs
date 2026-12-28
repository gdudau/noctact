import test from 'node:test'
import assert from 'node:assert/strict'
import {append,move,title,versions} from '../packages/library/collection.ts'
import {cycle,serverOrder,sorted} from '../packages/library/order.ts'

const a={id:'a',name:'Set 11',artist:'Alex',file:{size:100},bpm:92}
const b={id:'b',name:'Set 2',artist:'Alex',file:{size:90},bpm:120}
const c={id:'c',name:'Set 1',file:{size:0},bpm:null}
test('ordinea inițială rămâne intactă și datele absente apar la final',()=>{
  const tracks=[a,b,c]
  let order=cycle(null,'bpm')
  assert.deepEqual(sorted(tracks,order),[a,b,c])
  order=cycle(order,'bpm')
  assert.deepEqual(sorted(tracks,order),[b,a,c])
  assert.equal(serverOrder(order,['name','artist']),null)
  assert.equal(cycle(order,'bpm'),null)
  assert.deepEqual(sorted(tracks,cycle(null,'name')),[c,b,a])
  assert.deepEqual(sorted(tracks,cycle(null,'size')),[b,a,c])
  assert.deepEqual(tracks,[a,b,c])
  assert.equal(serverOrder(cycle(null,'artist'),['name','artist']).field,'artist')
})

test('Sidelist reordonează selecția fără duplicate sau modificări în catalog',()=>{
  const queue=[a,b,c]
  assert.equal(append(queue,{...a}),queue)
  assert.deepEqual(move(queue,2,1),[a,c,b])
  assert.deepEqual(move(queue,0,2),[b,c,a])
  assert.equal(move(queue,0,-1),queue)
  assert.deepEqual(queue,[a,b,c])
})

test('remixuri pentru titlul și artistul selectat',()=>{
  const remix={...a,id:'remix',name:'Set 11 (Club Remix)'}
  const edit={...a,id:'edit',name:'Set 11 - Radio Edit'}
  assert.equal(title(edit.name),'Set 11')
  assert.deepEqual(versions(a,[a,b,c,remix,edit,{...remix,artist:'Alt DJ'}]),[remix,edit])
  assert.deepEqual(versions(remix,[a,remix]),[a])
})

