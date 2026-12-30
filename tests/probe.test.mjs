import test from 'node:test'
import assert from 'node:assert/strict'
import { createTrial } from '../packages/android/outputs.ts'
import { moved, notes, report } from '../packages/ui/probe.ts'

const speaker = {id:2,name:'Pixel',kind:'speaker'}, usb = {id:9,name:'DAC',kind:'usb'}

test('proba de căști spune unde a ajuns de fapt sunetul',()=>{
  const places = [{...speaker,playing:true,routed:usb},{...usb,playing:true,routed:usb},{id:5,name:'JBL',kind:'bluetooth',playing:true,routed:null}]
  assert.deepEqual(places.map(moved),[true,false,false])
  assert.equal(moved({...speaker,playing:false,routed:usb}),false)
  const text = report({model:'Google Pixel',android:'16',rate:'48000',frames:'192'},places,{page:true,split:false,heard:'mixed'})
  assert.match(text,/speaker "Pixel": playing, MOVED to usb "DAC"/)
  assert.match(text,/usb "DAC": playing, route correct/)
  assert.match(text,/bluetooth "JBL": playing, route unknown/)
  assert.match(text,/console: playing\n- left\/right: off\nHeard: mixed$/)
  assert.deepEqual([0,1,2,9].map(notes),[2,3,4,6])
})

test('proba trece prin partea nativă, iar erorile ei ajung în pagină',()=>{
  const calls = []
  globalThis.noctactOutputs = {list:()=>JSON.stringify({value:[{...usb,playing:false,routed:null}]}),stop:id=>calls.push(id),
    start:()=>JSON.stringify({error:'AudioTrack'}),device:()=>JSON.stringify({value:{model:'X'}}),copy:text=>calls.push(text)}
  const trial = createTrial()
  assert.equal(trial.list()[0].name,'DAC')
  assert.equal(trial.about().model,'X')
  assert.throws(()=>trial.start(9,2),/AudioTrack/)
  trial.stop(9)
  trial.copy('text')
  assert.deepEqual(calls,[9,'text'])
})
