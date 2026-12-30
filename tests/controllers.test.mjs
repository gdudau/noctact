import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createMidiAccess, createSplitter } from '../packages/android/midi.ts'
import { createMidi } from '../packages/midi/service.ts'

test('pe Android mesajele tăiate sau lipite ajung întregi la consolă',()=>{
  const heard = [], split = createSplitter(data=>heard.push([...data].join()))
  // Stare repetată, un ceas la mijloc, un mesaj de sistem și unul cu o singură valoare.
  split([176,7])
  split([10,7,248,11,240,1,2,144,36])
  split([90,36,0,192,5,6,241,3,4,224,0,64])
  assert.deepEqual(heard,['176,7,10','176,7,11','144,36,90','144,36,0','192,5','192,6','224,0,64'])
})

test('un controler conectat la Android se învață, își aprinde LED-ul și pleacă la deconectare',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const saved = new Map(), log = [], sent = []
  const bus = {control:()=>undefined,trigger:id=>log.push(id),turn() {},hold() {},lit:id=>id==='Aplay'||undefined,onLight() {}}
  t.after(()=>['noctactMidi','noctactPorts','noctactHeard'].forEach(name=>delete globalThis[name]))
  globalThis.noctactMidi = {start:()=>true,send:(port,data)=>sent.push([port,...Buffer.from(data,'base64')].join())}
  const midi = createMidi(bus,createMidiAccess(),{getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)})
  await midi.start()
  assert.equal(midi.snapshot().state,'ready')
  const plugged = [{name:'DDJ',inputs:['3:0'],outputs:['3:0']}]
  noctactPorts(plugged)
  assert.deepEqual(midi.snapshot().devices,['DDJ'])
  const press = ()=>noctactHeard(['3:0',Buffer.from([144,36,90,144,36,0]).toString('base64')])
  midi.learn('DDJ','Aplay')
  press()
  t.mock.timers.tick(120)
  assert.ok(sent.includes('3:0,144,36,127'))
  // Alt controler conectat nu schimbă porturile celui dintâi.
  noctactPorts([...plugged,{name:'Pad',inputs:['4:0'],outputs:[]}])
  press()
  assert.deepEqual(log,['Aplay'])
  noctactPorts([])
  assert.deepEqual(midi.snapshot().devices,[])
  press()
  assert.equal(log.length,1)
  globalThis.noctactMidi.start = ()=>false
  const none = createMidi(bus,createMidiAccess(),{getItem:()=>null,setItem() {}})
  await none.start()
  assert.equal(none.snapshot().state,'denied')
})
