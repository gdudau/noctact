import { useEffect, useRef, useState, type RefObject } from 'react'
import { alignment } from '../audio/beat.mjs'
import { createFollow, type Pair } from '../audio/follow'
import { push, settle } from '../audio/settle.mjs'
import type { Desk } from '../automix/ports'
import { tr } from '../language/translate.mjs'
import { matchBeat } from './matchBeat'
import type { Range } from './usePads'
import type { Wave } from './useWave'

const pace = 60
type Setup = {
  // What each deck is heard to play, also while a loop repeats from the memory.
  heard:Pair['media'][],
  index:number,media:HTMLAudioElement,other:HTMLAudioElement,desks:(Desk|undefined)[],
  beat:Wave['beat'],master:Wave['beat'],leader?:string,duration:number,range?:Range,limit:number,exit:()=>void,
  bend:(rate:number)=>void,setError:(text:string)=>void,settling:RefObject<(()=>void)|undefined>
}

// SYNC stays on: this deck follows the tempo and the beat of the other one until it is released.
// Only one deck can follow, so choosing one releases the other.
export function useSync(setup:Setup) {
  const latest = useRef(setup)
  latest.current = setup
  const {index,media,other,heard,desks,settling} = setup
  const [on,set] = useState(false)
  const locked = useRef(false)
  function lock(value:boolean) {
    locked.current = value
    set(value)
  }
  const [follow] = useState(()=>createFollow({
    pair:()=>{
      const {beat,master,limit} = latest.current
      return {media:heard[index],other:heard[1-index],beat,master,limit,steady:whole() && desks[1-index]?.whole()!==false}
    },
    bend:rate=>latest.current.bend(rate),
    nudge(error) {
      settling.current?.()
      settling.current = push(media,error)
    },
    jump(error) {
      const {range,duration} = latest.current
      const time = heard[index].currentTime+error
      if (time<(range?.start??0) || time>=(range?.end??duration)) return
      settling.current?.()
      media.currentTime = time
    }
  }))
  // Loops shorter than a beat, or set by hand, leave the grid on purpose.
  function whole() {
    const {range} = latest.current
    return !range || range.beats>=1
  }
  function free() {
    if (locked.current) lock(false)
  }
  // SYNC by hand moves at most half a beat. AutoMix may also ask for the bars to meet.
  function start(bars=false) {
    const {beat,master,duration,limit,bend,exit,setError} = latest.current
    const matched = matchBeat({media,other,beat,master,duration,bars,limit,bend,exit,settling})
    if (matched===undefined) return false
    setError(matched ? '' : tr('SYNC necesită o ajustare mai mare de ±{limit}%. Verifică BPM-ul cu ÷2 sau ×2.',{limit:Math.round(limit*100)}))
    if (!matched) return false
    desks[1-index]?.free()
    follow.reset()
    lock(true)
    return true
  }
  useEffect(()=>{
    if (!on) return
    const timer = setInterval(()=>{
      if (!locked.current || follow.tick()) return
      lock(false)
      latest.current.setError(tr('SYNC s-a oprit: tempourile diferă cu mai mult de ±{limit}%.',{limit:Math.round(latest.current.limit*100)}))
    },pace)
    return ()=>clearInterval(timer)
  },[on])
  // Another track on the leading deck must not change the tempo of the one being heard.
  useEffect(()=>{if (!media.paused) free()},[setup.leader])
  // The nearest position that is on the beat of the other deck, while SYNC joins the two.
  function fit(time:number) {
    const {beat,master,duration,limit} = latest.current
    if (other.paused || !beat || !master || !(locked.current || desks[1-index]?.following())) return time
    const match = alignment(beat,master,time,heard[1-index].currentTime,other.defaultPlaybackRate,false,limit)
    if (!match) return time
    const place = match.time<0 ? match.time+match.step : match.time
    return place<duration ? place : time
  }
  // A jump by whole beats must stay on the beat, although the seek itself takes a moment.
  function leap(time:number) {
    settling.current?.()
    const start = performance.now()
    media.currentTime = time
    if (!media.paused) settling.current = settle(media,()=>
      time+(performance.now()-start)/1000*media.defaultPlaybackRate-media.currentTime)
  }
  return {on,start,free,fit,leap,whole,following:()=>locked.current,shift:follow.shift,
    toggle:()=>locked.current ? free() : void start()}
}
