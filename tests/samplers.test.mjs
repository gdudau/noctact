import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createSample } from '../packages/audio/sample.ts'
import { blank, createKit, parse, storage } from '../packages/samplers/clips.ts'
import { storage as session } from '../packages/session/session.ts'
import { command, groups, initial } from '../packages/keyboard/layout.ts'

const clip = {track:{id:'3',name:'Trei'},start:7.5,length:10,volume:35}
function disk(entries=[]) {
  const data = new Map(entries)
  return {data,getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)}
}

test('samplerele revin la pornire, cu start, lungime și volum',()=>{
  const store = disk()
  createKit(store).save({volume:80,clips:blank().clips.with(5,clip)})
  const {state} = createKit(store)
  assert.equal(state.volume,80)
  assert.deepEqual(state.clips[5],clip)
  assert.equal(state.clips.length,8)
})

test('cele patru pad-uri din sesiunea veche se păstrează',()=>{
  const old = {track:{id:'jellyfin:x',name:'R',source:'jellyfin'},start:2}
  const store = disk([[session,JSON.stringify({pads:[null,old,null,null]})]])
  assert.deepEqual(createKit(store).state.clips[1],{...old,length:3,volume:50})
  store.data.delete(session)
  assert.equal(createKit(store).state.clips[1].start,2)
})

test('valorile greșite ale samplerelor sunt ignorate',()=>{
  for (const raw of [null,'','{','null','{"clips":5}']) assert.deepEqual(parse(raw),blank())
  const {volume,clips} = parse(JSON.stringify({volume:900,clips:[{track:{id:'1',name:'A'},start:-1,length:7,volume:'x'},{track:{}}]}))
  assert.equal(volume,100)
  assert.deepEqual(clips.slice(0,2),[{track:{id:'1',name:'A'},start:0,length:3,volume:50},null])
  const broken = {getItem(){throw Error()},setItem(){throw Error()}}
  const kit = createKit(broken)
  kit.save({...blank(),volume:10})
  assert.equal(kit.state.volume,10)
})

test('numpad-ul pornește samplerele, iar comenzile există în Controlere',()=>{
  assert.equal(command(initial,'Numpad1'),'Ssample0')
  assert.equal(command(initial,'Numpad8'),'Ssample7')
  assert.ok(groups.find(({id})=>id==='S').items.some(([id])=>id==='hush'))
})

function stage(t,track) {
  t.mock.timers.enable({apis:['setTimeout']})
  const made = [], ends = []
  const old = globalThis.Audio
  t.after(()=>{globalThis.Audio = old})
  globalThis.Audio = class {
    constructor() {made.push(this)}
    currentTime = 0
    paused = true
    play() {this.paused = false;return Promise.resolve()}
    pause() {this.paused = true}
    removeAttribute() {this.src = ''}
    load() {}
  }
  const param = ()=>({value:1,cancelScheduledValues(){},setTargetAtTime(value){this.value = value}})
  const node = ()=>({gain:param(),connect:target=>target,disconnect(){}})
  const output = {context:{currentTime:0,createGain:node,createMediaElementSource:node,resume:()=>Promise.resolve()}}
  return {made,ends,sample:createSample(output,track,{start:2,length:3},failed=>ends.push(failed))}
}

test('un sampler local așteaptă pregătit, se oprește la lungimea aleasă și poate porni din nou',t=>{
  const {made,ends,sample} = stage(t,{url:'deckmedia://local/audio/8'})
  sample.prepare()
  const [media] = made
  media.duration = 12
  media.onloadedmetadata()
  assert.deepEqual([media.currentTime,media.paused],[2,true])
  sample.play()
  assert.equal(media.paused,false)
  media.onplaying()
  media.currentTime = 5
  t.mock.timers.tick(3000)
  assert.deepEqual(ends,[false])
  t.mock.timers.tick(30)
  assert.deepEqual([media.currentTime,media.paused],[2,true])
  sample.play()
  assert.equal(made.length,1)
  sample.close()
  assert.equal(media.src,'')
  assert.deepEqual(ends,[false,false])
})

test('un sampler de pe server se deschide doar la apăsare și se închide după redare',t=>{
  const {made,ends,sample} = stage(t,{url:'deckmedia://jellyfin/x',source:'jellyfin'})
  sample.prepare()
  assert.equal(made.length,0)
  sample.play()
  made[0].duration = 60
  made[0].onloadedmetadata()
  assert.equal(made[0].currentTime,2)
  sample.stop()
  t.mock.timers.tick(30)
  assert.equal(made[0].src,'')
  sample.play()
  made[1].duration = 1
  made[1].onloadedmetadata()
  assert.deepEqual(ends,[false,true])
})
