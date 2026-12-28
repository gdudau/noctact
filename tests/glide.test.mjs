import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { createGlide } from '../packages/audio/glide.ts'
import { gains } from '../packages/audio/curve.mjs'
import { manager } from '../packages/extension-host/manager.cjs'
import { readExtension } from '../packages/extension-host/manifest.cjs'
import { result } from '../packages/extension-host/result.cjs'
import { command, initial, bind, parse } from '../packages/keyboard/layout.ts'
import { customId, customParts } from '../packages/keyboard/custom.ts'
import { target } from '../packages/midi/targets.ts'
import { createRouter } from '../packages/midi/router.ts'
import { decode } from '../packages/midi/message.ts'

const near = (a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b)
function setup(state='running') {
  const ctx = {currentTime:0,state}
  const calls = []
  const param = side=>({
    setTargetAtTime:value=>calls.push(['set',side,value]),
    setValueCurveAtTime:(curve,time,length)=>calls.push(['curve',side,curve,time,length]),
    cancelScheduledValues:()=>{},cancelAndHoldAtTime:time=>calls.push(['hold',side,time])
  })
  const glide = createGlide(ctx,[param(0),param(1)])
  glide.place(0)
  calls.length = 0
  return {ctx,calls,glide,curves:()=>calls.filter(([kind])=>kind==='curve')}
}

for (const to of [-1,1]) test('tranziția spre '+to+' urmează curba crossfaderului și se încheie exact',()=>{
  const {ctx,glide,curves} = setup()
  glide.start(to,.5)
  for (const [,side,curve,time,length] of curves()) {
    assert.deepEqual([time,length],[0,.5])
    for (const share of [0,.5,1]) assert.ok(Math.abs(curve[share*128]-gains(to*share)[side])<1e-6)
  }
  ctx.currentTime = .25
  assert.deepEqual(glide.read(),{position:to/2,target:to})
  ctx.currentTime = 1
  assert.deepEqual(glide.read(),{position:to,target:undefined})
})

test('atingerea oprește pe loc, iar o comandă nouă pleacă din poziția atinsă',()=>{
  const {ctx,calls,glide,curves} = setup()
  let seen = 0
  glide.watch(()=>seen++)
  glide.start(1,4)
  ctx.currentTime = 1
  glide.stop()
  assert.deepEqual(glide.read(),{position:.25,target:undefined})
  const [first,second] = calls.slice(2)
  assert.deepEqual(first,['hold',0,1])
  near(second[2],gains(.25)[0])
  glide.stop()
  assert.equal(seen,2)
  glide.start(-1,1)
  near(curves()[2][2][0],gains(.25)[0])
  ctx.currentTime = 1.5
  // A manual position wins at once.
  glide.place(.8)
  assert.deepEqual(glide.read(),{position:.8,target:undefined})
})

test('fără ceas audio sau fără drum, crossfaderul ajunge direct',()=>{
  const {glide,curves} = setup('suspended')
  glide.start(1,5)
  assert.deepEqual(glide.read(),{position:1,target:undefined})
  assert.equal(curves().length,0)
})

test('mixerul se mișcă doar la o comandă, cu permisiune și limite',()=>{
  const info = {permissions:['mixer:control'],commands:[]}
  assert.deepEqual(result({mixer:{crossfader:1,ms:500,extra:1}},info,true).mixer,{crossfader:1,ms:500})
  assert.deepEqual(result({mixer:{stop:true}},info,true).mixer,{stop:true})
  assert.throws(()=>result({mixer:{crossfader:1,ms:500}},info),/doar la o comandă/)
  assert.throws(()=>result({mixer:{crossfader:1,ms:500}},{...info,permissions:[]},true),/mixer:control/)
  for (const wrong of [null,{},{crossfader:2,ms:1},{crossfader:1,ms:-1},{crossfader:1,ms:120001},{crossfader:'1',ms:1},{crossfader:NaN,ms:1}])
    assert.throws(()=>result({mixer:wrong},info,true),/greșită/)
})

test('Auto-Crossfader folosește duratele alese și tempoul piesei care iese',async t=>{
  const folder = mkdtempSync(join(tmpdir(),'dga162-'))
  const item = await readExtension(fileURLToPath(new URL('../extensions/auto-crossfader/',import.meta.url)))
  const host = manager(join(folder,'e.sqlite'),[item],{})
  t.after(()=>{host.close();rmSync(folder,{recursive:true,force:true})})
  const {id} = item.info
  assert.equal(host.change(id,'enable')[0].running,true)
  const ask = async (name,a=120,b=null)=>host.execute(id,name,{decks:[{bpm:a},{bpm:b}]})
  assert.deepEqual((await ask('fast-b')).mixer,{crossfader:1,ms:500})
  host.configure(id,'fast',1000)
  assert.deepEqual((await ask('fast-a')).mixer,{crossfader:-1,ms:1000})
  assert.equal((await ask('beats-b',120,60)).mixer.ms,8000)
  assert.equal((await ask('beats-a',120,60)).mixer.ms,16000)
  assert.equal((await ask('beats-a')).mixer.ms,8000)
  assert.match((await ask('beats-b',null)).text,/Niciun BPM/)
  assert.deepEqual((await ask('stop')).mixer,{stop:true})
  host.change(id,'disable')
  await assert.rejects(ask('fast-b'),/activată/)
})

test('comenzile extensiilor primesc taste și butoane MIDI, păstrate la repornire',()=>{
  const action = customId('dga.auto-crossfader','fast-b')
  assert.deepEqual(customParts(action),{extension:'dga.auto-crossfader',command:'fast-b'})
  const saved = parse(JSON.stringify({0:bind(initial,'KeyG',action),3:{full:true,keys:{KeyG:'Erau',KeyH:'E../x'}}}))
  assert.equal(command(saved[0],'KeyG'),action)
  assert.deepEqual(saved[3].keys,{})
  assert.equal(target(action).kind,'trigger')
  assert.equal(target('E../x'),undefined)
})

test('faderul fizic mișcat în timpul tranziției redă controlul, tremurul nu',()=>{
  let touched = 0
  const control = {min:-1,max:1,read:()=>-1,write(){},touch:()=>touched++}
  const router = createRouter({control:()=>control})
  const send = value=>router.handle({'cc:1:8':{target:'Mcross',mode:'absolute'}},decode([0xb0,8,value]))
  for (const value of [100,101,100,99]) send(value)
  assert.equal(touched,0)
  assert.equal(send(90),'waiting')
  assert.equal(touched,1)
})
