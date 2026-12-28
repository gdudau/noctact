import {test} from 'node:test'
import assert from 'node:assert/strict'
import {locate,plan,readSetup} from '../packages/ui/outputs.ts'

const speakers={id:'s1',label:'Boxe'}, phones={id:'p1',label:'Căști'}, screen={id:'m1',label:'Monitor'}
const all=[speakers,phones,screen]
const setup=patch=>({blend:0,level:.5,...patch})

test('boxele și căștile primesc dispozitive separate',()=>{
  assert.deepEqual(plan(setup({main:speakers,cue:phones}),all),{main:'s1',lost:false,cue:'p1',state:'on'})
  assert.deepEqual(plan(setup({}),all),{main:'',lost:false,cue:'',state:'off'})
})

test('căștile deconectate nu trec pe boxe, iar boxele revin la ieșirea implicită',()=>{
  assert.deepEqual(plan(setup({main:speakers,cue:phones}),[speakers]),{main:'s1',lost:false,cue:'',state:'missing'})
  assert.deepEqual(plan(setup({main:speakers,cue:phones}),[phones]),{main:'',lost:true,cue:'p1',state:'on'})
})

test('aceeași ieșire pentru boxe și căști este refuzată',()=>{
  const {cue,state}=plan(setup({main:phones,cue:phones}),all)
  assert.deepEqual([cue,state],['','same'])
})

test('dispozitivul se regăsește după nume doar când numele este unic',()=>{
  const old={id:'vechi',label:'Căști'}
  assert.equal(locate(old,all),phones)
  assert.equal(locate(old,[phones,{id:'p2',label:'Căști'}]),undefined)
})

test('configurația salvată greșit nu blochează pornirea',()=>{
  assert.deepEqual(readSetup('{'),{blend:0,level:.5})
  const {main,cue,blend,level}=readSetup(JSON.stringify({main:{id:3},cue:phones,blend:7,level:.2}))
  assert.deepEqual([main,cue,blend,level],[undefined,phones,0,.2])
})
