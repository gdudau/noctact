import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decode, position } from '../packages/midi/message.ts'
import { bind, parse } from '../packages/midi/mapping.ts'
import { createCapture } from '../packages/midi/learn.ts'
import { createRouter } from '../packages/midi/router.ts'
import { createMidi, storage } from '../packages/midi/service.ts'
import { sections, target } from '../packages/midi/targets.ts'
import { createNudge } from '../packages/audio/nudge.ts'

function desk(value=0,min=-1,max=1) {
  const log = []
  const control = {min,max,read:()=>value,write:v=>{value=v}}
  return {log,get value() {return value},set value(v) {value=v},
    bus:{control:id=>id==='Hnone'?undefined:control,trigger:id=>log.push(id),turn:(id,n)=>log.push([id,n]),
      hold:(id,down)=>log.push([id,down]),lit:id=>id==='Aplay'||undefined,onLight() {}}}
}
const cc = (number,value,channel=1)=>decode([175+channel,number,value])

test('mesajele MIDI sunt decodate, iar cele de sistem ignorate',()=>{
  assert.deepEqual(decode([0x91,36,100]),{id:'note:2:36',type:'note',channel:2,number:36,value:100})
  assert.equal(decode([0x81,36,64]).value,0)
  assert.equal(decode([0xe0,0,64]).value,8192)
  for (const status of [0xf0,0xf8,0xfe,0xc0]) assert.equal(decode([status,1]),undefined)
  assert.deepEqual([0,64,127].map(v=>position(v,false)),[0,.5,1])
  assert.deepEqual([0,8192,16383].map(v=>position(v,true)),[0,.5,1])
})

test('faderul preia comanda abia când trece prin valoarea din aplicație',()=>{
  const d = desk(), router = createRouter(d.bus)
  const map = {'cc:1:8':{target:'Mcross',mode:'absolute'}}
  assert.equal(router.handle(map,cc(8,0)),'waiting')
  assert.equal(router.handle(map,cc(8,40)),'waiting')
  assert.equal(d.value,0)
  assert.equal(router.handle(map,cc(8,80)),'done')
  assert.ok(d.value>.2)
  assert.equal(router.handle(map,cc(8,127)),'done')
  assert.equal(d.value,1)
  // The mouse moved it, so the fader has to meet it again.
  d.value = -.5
  assert.equal(router.handle(map,cc(8,126)),'waiting')
  assert.equal(d.value,-.5)
  map['cc:1:8'].invert = true
  router.reset()
  assert.equal(router.handle(map,cc(8,95)),'done')
  assert.ok(Math.abs(d.value+.5)<.03)
})

test('butoanele declanșează o dată pe apăsare, pe note și pe CC',()=>{
  const d = desk(), router = createRouter(d.bus)
  const map = {'note:1:36':{target:'Aplay',mode:'button'},'cc:1:20':{target:'Bplay',mode:'button'}}
  for (const bytes of [[144,36,90],[128,36,0],[144,36,1],[144,36,0]]) router.handle(map,decode(bytes))
  assert.deepEqual(d.log,['Aplay','Aplay'])
  d.log.length = 0
  for (const value of [127,0,127,127,30]) router.handle(map,cc(20,value))
  assert.deepEqual(d.log,['Bplay','Bplay','Bplay'])
})

test('atingerea jogului are apăsare și eliberare, inclusiv la deconectare',()=>{
  const d = desk(), router = createRouter(d.bus)
  const map = {'note:1:54':{target:'Atouch',mode:'button'}}
  for (const value of [127,127,0,127]) router.handle(map,decode([144,54,value]))
  router.reset()
  assert.deepEqual(d.log,[['Atouch',true],['Atouch',false],['Atouch',true],['Atouch',false]])
  assert.deepEqual(parse('{"X":{"cc:1:3":{"target":"Ajog","mode":"twos","ticks":5},"cc:1:4":{"target":"Bjog","mode":"twos","ticks":720}}}').X,
    {'cc:1:3':{target:'Ajog',mode:'twos'},'cc:1:4':{target:'Bjog',mode:'twos',ticks:720}})
})

test('semnalul pe 14 biți și codificatoarele relative',()=>{
  const d = desk(1,.84,1.16), router = createRouter(d.bus)
  const map = {'cc:1:0':{target:'Atempo',mode:'fine'},'cc:1:40':{target:'Lscroll',mode:'twos'},
    'cc:1:41':{target:'Ajog',mode:'offset',ticks:4},'cc:1:42':{target:'Again',mode:'signed'}}
  assert.equal(router.handle(map,cc(0,64)),undefined)
  assert.equal(router.handle(map,cc(32,0)),'done')
  assert.equal(d.value,1)
  router.handle(map,cc(0,64)); router.handle(map,cc(32,1))
  assert.ok(d.value>1 && d.value<1.0001)
  for (const [n,v] of [[40,1],[40,127],[41,66],[41,63],[41,64]]) router.handle(map,cc(n,v))
  assert.deepEqual(d.log,[['Lscroll',1],['Lscroll',-1],['Ajog',.5],['Ajog',-.25]])
  const before = d.value
  router.handle(map,cc(42,65))
  assert.ok(d.value<before)
})

test('MIDI Learn recunoaște tipul de control',()=>{
  const learn = (kind,...messages)=>{
    const run = createCapture(kind)
    messages.forEach(run.add)
    return run.finish()
  }
  assert.deepEqual(learn('trigger',decode([128,36,0]),decode([144,36,90])),{control:'note:1:36',mode:'button'})
  assert.equal(learn('value',decode([144,36,90])),undefined)
  assert.equal(learn('value',...[62,63,64,65,66].map(v=>cc(7,v))).mode,'absolute')
  assert.equal(learn('value',...[1,2,3,4].map(v=>cc(7,v))).mode,'absolute')
  assert.equal(learn('value',...[1,1,1,127].map(v=>cc(7,v))).mode,'twos')
  assert.deepEqual(learn('value',cc(0,64),cc(32,5),cc(0,64),cc(32,90)),{control:'cc:1:0',mode:'fine'})
  assert.deepEqual(learn('value',decode([224,0,64])),{control:'bend:1',mode:'fine'})
  assert.equal(learn('turn',cc(9,1),cc(9,65)).mode,'signed')
  assert.equal(learn('turn',cc(9,65),cc(9,63)).mode,'offset')
  // A neighbouring fader that trembles does not win.
  assert.equal(learn('value',cc(3,20),...[10,11,12].map(v=>cc(7,v))).control,'cc:1:7')
})

test('maparea salvată este validată, cu o singură legătură pe comandă',()=>{
  let map = bind({},'cc:1:1',{target:'Mcross',mode:'absolute'})
  map = bind(map,'cc:1:2',{target:'Mcross',mode:'absolute'})
  assert.deepEqual(Object.keys(map),['cc:1:2'])
  assert.deepEqual(parse('stricat'),{})
  assert.deepEqual(parse('null'),{})
  assert.deepEqual(parse(JSON.stringify({X:{'cc:1:2':{target:'Mcross',mode:'absolute',rest:1},'cc:99:2':{target:'Mmaster',mode:'absolute'},
    'cc:1:3':{target:'necunoscut',mode:'button'},'note:1:1':{target:'Mmaster',mode:'absolute'}},Y:null})),
    {X:{'cc:1:2':{target:'Mcross',mode:'absolute'}}})
  const ids = sections.flatMap(s=>s.targets.map(t=>t.id))
  assert.equal(new Set(ids).size,ids.length)
  assert.equal(target('Aplay').kind,'trigger')
  assert.equal(target('Broll2').kind,'hold')
  assert.equal(target('Bjump7').kind,'trigger')
})

test('serviciul învață, salvează și reia maparea la reconectare',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const saved = new Map(), d = desk()
  const store = {getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)}
  const port = {name:'Mixer X',state:'connected'}, loop = {name:'Midi Through Port-0',state:'connected'}
  const lamps = []
  const access = {inputs:new Map([[1,port],[2,loop]]),
    outputs:new Map([[1,{name:'Mixer X',state:'connected',send:m=>lamps.push(m.join())}]])}
  const send = (...bytes)=>port.onmidimessage({data:bytes})
  let asked = 0
  const midi = createMidi(d.bus,async()=>{asked++; return access},store)
  midi.resume()
  assert.equal(asked,0)
  await midi.start()
  assert.deepEqual(midi.snapshot().devices,['Mixer X'])
  midi.learn('Mixer X','Aplay')
  send(176,7,10)
  send(144,36,90)
  t.mock.timers.tick(120)
  // Learning a button never runs its command.
  assert.deepEqual(d.log,[])
  send(144,36,90)
  assert.deepEqual(d.log,['Aplay'])
  assert.deepEqual(lamps,['144,36,127'])
  midi.setLight('Mixer X',{on:false})
  assert.deepEqual(lamps,['144,36,127','144,36,0'])
  midi.learn('Mixer X','Bplay')
  send(144,36,90)
  t.mock.timers.tick(120)
  assert.match(midi.snapshot().notice,/Deck A · Redare/)
  assert.deepEqual(JSON.parse(saved.get(storage)),{'Mixer X':{'note:1:36':{target:'Bplay',mode:'button'}}})
  port.state = 'disconnected'
  access.onstatechange()
  assert.deepEqual(midi.snapshot().devices,[])
  const next = createMidi(d.bus,async()=>{asked++; return access},store)
  next.resume()
  assert.equal(asked,2)
  midi.remove('Mixer X','Bplay')
  assert.deepEqual(midi.snapshot().maps,{})
  const refused = createMidi(d.bus,async()=>{throw new Error('nu')},store)
  await refused.start()
  assert.equal(refused.snapshot().state,'denied')
})

test('jogul decalează faza în redare și poziția în pauză, apoi revine la tempo',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  let time = 0
  const media = {paused:false,currentTime:10,duration:20,playbackRate:1.02,defaultPlaybackRate:1.02}
  const nudge = createNudge(media,()=>time)
  const step = 1/250
  for (let i=0;i<5;i++) nudge(step)
  assert.ok(Math.abs(media.playbackRate-1.02*1.06)<1e-9)
  t.mock.timers.tick(200)
  assert.equal(media.playbackRate,1.02)
  nudge(-2*step)
  assert.ok(media.playbackRate<1.02)
  nudge(2*step)
  assert.equal(media.playbackRate,1.02)
  media.paused = true
  nudge(.5)
  assert.ok(Math.abs(media.currentTime-10.9)<1e-9)
  nudge(1e6)
  assert.equal(media.currentTime,20)
})
