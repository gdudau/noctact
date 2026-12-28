import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHand } from '../packages/audio/hand.ts'
import { createLights, lightMessage, parseLights } from '../packages/midi/lights.ts'

function platter(paused=false) {
  let time = 0
  const log = []
  const media = {currentTime:10,paused,pause() {this.paused = true},async play() {this.paused = false}}
  const hand = createHand(media,()=>20,()=>({start:()=>log.push('start'),
    play:(at,speed)=>log.push([+at.toFixed(3),+speed.toFixed(2)]),stop:()=>log.push('stop')}),()=>time)
  return {media,hand,log,wait:ms=>{time += ms}}
}

test('mâna oprește piesa, o mișcă în ambele sensuri și reia redarea',()=>{
  const {media,hand,log,wait} = platter()
  assert.equal(hand.begin(),true)
  assert.equal(hand.begin(),false)
  assert.equal(media.paused,true)
  // Steps closer than 10 ms are played together.
  wait(5); hand.move(.01)
  assert.equal(media.currentTime,10)
  wait(5); hand.move(.01)
  assert.ok(Math.abs(media.currentTime-10.02)<1e-9)
  wait(20); hand.move(-.02)
  hand.end()
  assert.deepEqual(log,['start',[10,2],[10.02,-1],'stop'])
  assert.equal(media.paused,false)
  assert.ok(Math.abs(media.currentTime-10)<1e-9)
})

test('mâna respectă pauza și capetele piesei',()=>{
  const still = platter(true)
  still.hand.begin(); still.wait(20); still.hand.move(-100); still.hand.end()
  assert.equal(still.media.currentTime,0)
  assert.equal(still.media.paused,true)
  const end = platter()
  end.hand.begin(); end.wait(20); end.hand.move(100); end.hand.end()
  assert.equal(end.media.paused,true)
  end.hand.move(-5)
  assert.equal(end.media.currentTime,20)
})

test('LED-urile urmăresc starea și se sting la cerere',()=>{
  assert.deepEqual(lightMessage('note:2:36',127),[145,36,127])
  assert.deepEqual(lightMessage('cc:1:20',0),[176,20,0])
  const state = {Aplay:true,Acue:false}, sent = []
  const lamps = createLights(id=>state[id])
  const map = {'note:1:1':{target:'Aplay',mode:'button'},'note:1:2':{target:'Acue',mode:'button'},
    'note:1:3':{target:'Async',mode:'button'},'cc:1:4':{target:'Mcross',mode:'absolute'}}
  const light = {on:true,value:5}
  assert.equal(lamps.attach('X',{send:m=>sent.push(m.join())}),true)
  lamps.show('X',map,light)
  lamps.show('X',map,light)
  assert.deepEqual(sent.splice(0),['144,1,5'])
  lamps.repeat('X','note:1:1',map,light)
  state.Aplay = false
  lamps.show('X',map,light,'Aplay')
  assert.deepEqual(sent.splice(0),['144,1,5','144,1,0'])
  state.Aplay = true
  lamps.show('X',map,light)
  lamps.dark()
  assert.deepEqual(sent.splice(0),['144,1,5','144,1,0'])
  assert.deepEqual(parseLights('{"X":{"on":false,"value":9},"Y":{"value":400}}'),{X:{on:false,value:9}})
  assert.deepEqual(parseLights('stricat'),{})
})
