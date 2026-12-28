import assert from 'node:assert/strict'
import { createDriver } from '../../packages/automix/driver.ts'

export const beat = {bpm:120,offset:0}
export const song = (id,more)=>({id,name:'Piesa '+id,length:60,beat,...more})

// Two decks and a crossfader that move with an invented clock.
export function stage(list,{first,beats=16,swaps=true}={}) {
  let clock = 0, queue = list, position = 0, move
  const said = [], synced = [], matched = [], bass = [], freed = []
  const decks = [0,1].map(()=>({track:undefined,media:{paused:true,ended:false,error:null,currentTime:0,duration:NaN,
    defaultPlaybackRate:1,readyState:0,loop:false,pause() {this.paused = true}}}))
  const volumes = [80,80]
  function load(index,track) {
    assert.ok(decks[index].media.paused,'un deck în redare nu se înlocuiește')
    const copy = {...track}
    decks[index].track = copy
    Object.assign(decks[index].media,{paused:true,ended:false,currentTime:0,duration:track.length,readyState:1,
      error:track.broken ? {} : null})
  }
  if (first) {
    load(0,first)
    decks[0].media.paused = false
  }
  const glide = {
    read:()=>({position,target:move?.to}),
    start(to,seconds) {move = seconds ? {to,speed:(to-position)/seconds} : (position = to,undefined)},
    stop() {move = undefined}
  }
  const driver = createDriver({
    side:index=>({media:decks[index].media,track:decks[index].track,beat:decks[index].track?.beat}),
    desk:index=>({free:()=>freed.push(index),bend(rate) {decks[index].media.defaultPlaybackRate = rate},reset() {decks[index].media.loop = false;this.bend(1)},
      sync(bars) {synced.push(index);matched.push(bars);this.bend(decks[1-index].track.beat.bpm*decks[1-index].media.defaultPlaybackRate/decks[index].track.beat.bpm);return true}}),
    queue:()=>queue,take:id=>{queue = queue.filter(track=>track.id!==id)},load,
    play:async index=>{
      if (decks[index].track.refuses) throw Error('nu')
      decks[index].media.paused = false
    },
    bass:{hush:index=>bass.push(['hush',index]),swap:(from,to,delay)=>bass.push(['swap',from,to,delay]),restore:()=>bass.push(['restore'])},swaps:()=>swaps,
    glide,volume:index=>volumes[index],beats:()=>beats,say:text=>said.push(text),now:()=>clock*1000
  })
  async function run(seconds,until=()=>false) {
    for (let i=0;i<seconds*5 && !until();i++) {
      clock += .2
      for (const {media} of decks) {
        if (media.paused || media.ended) continue
        media.currentTime += .2*media.defaultPlaybackRate
        if (media.currentTime>=media.duration) {
          if (media.loop) media.currentTime = 0
          else Object.assign(media,{currentTime:media.duration,ended:true,paused:true})
        }
      }
      if (move) {
        position += move.speed*.2
        if ((move.to-position)*move.speed<=0) {position = move.to;move = undefined}
      }
      driver.tick()
      await null
      await null
    }
  }
  return {decks,driver,run,load,glide,said,synced,matched,bass,freed,volumes,queue:()=>queue.map(track=>track.id),place(value) {position = value;move = undefined},
    set(next) {queue = next},position:()=>position,phase:()=>driver.read().phase}
}
