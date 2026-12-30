import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { beatJump, beatLoop, manualLoop, wrapTime } from '../audio/loops.mjs'
import { wholeLoop } from '../audio/quantize.mjs'
import { erased, saveCue } from '../sources/erased'
import { markers } from '../sources/markers.mjs'
import type { Track } from '../sources/local'
import type { Seam } from '../audio/seam'
import type { Wave } from './useWave'
import type { Landing } from './landing'
import { tr } from '../language/translate.mjs'

export type Range = {start:number,end:number,beats:number}
export const colors = ['#ff686e','#ffad54','#ffe16b','#78e697','#47dfdd','#6dacf9','#bc91ff','#fa83cf']
export const sizes = [1,2,4,8,16]
export const jumps = [-1,-4,-8,-16,1,4,8,16]

export function usePads(media:HTMLAudioElement,{heard,watch,take,count}:Seam,track:Track|undefined,beat:Wave['beat'],play:()=>void,landing:RefObject<Landing|undefined>,slip:boolean) {
  const points = useSyncExternalStore(markers.subscribe,()=>markers.read(track?.id)) as (number|undefined)[]
  const [range,setRange] = useState<Range>()
  const [pending,setPending] = useState<number>()
  const [notice,notify] = useState('')
  // How far the loop has kept the track behind. It is counted in track time, so tempo and pauses need no care.
  const behind = useRef(0)
  function exit() {
    behind.current = 0
    setRange(undefined)
    setPending(undefined)
    notify('')
  }
  // Leaving by hand. Any other way out already says where the track goes.
  function leave() {
    count()
    const time = heard.currentTime+behind.current
    const jumps = slip && !!range && behind.current!==0 && time>=0 && time<media.duration-.05
    exit()
    if (jumps) landing.current?.leap(time)
  }
  useEffect(()=>{ exit() },[track])
  useEffect(()=>{
    if (range) return watch(range,exit,back=>{behind.current += back})
  },[media,range])
  function cue(index:number,erase:boolean) {
    const now = heard.currentTime
    const position = landing.current?.snap(now)??now
    const old = points[index]
    const time = markers.edit(track?.id,index,position,erase)
    if (time === undefined) {
      if (!track) return
      saveCue(track,index,erase ? null : position)
      if (!erase) erased.forget(track.id,index)
      else if (old!==undefined) erased.add({track,slot:index,time:old})
      return
    }
    exit()
    landing.current?.land(time)
    if (media.paused) play()
  }
  // Only on an empty pad.
  function place(index:number,time:number) {
    if (!track || points[index]!==undefined) return
    markers.edit(track.id,index,time,false)
    saveCue(track,index,time)
    erased.forget(track.id,index)
  }
  function activate(next:Range) {
    media.loop = false
    setPending(undefined)
    setRange(next)
    notify('')
    // The memory of the deck needs no jump, so nothing is heard at the join.
    if (take(next)) return
    // Past the end the rhythm continues inside the loop, as if it had been there all along.
    const now = media.currentTime
    const place = now<next.start ? next.start : wrapTime(now,next)
    if (place===now) return
    behind.current += now-place
    media.currentTime = place
  }
  function loop(index:number) {
    if (index===7 || (index<5 && range?.beats===sizes[index])) return leave()
    if (index===5) {
      exit()
      setPending(landing.current?.snap(heard.currentTime)??heard.currentTime)
      return
    }
    if (index===6) {
      const match = landing.current?.quantize && pending!==undefined && wholeLoop(pending,heard.currentTime,beat,media.duration) ||
        manualLoop(pending,heard.currentTime,media.duration)
      if (!match) return notify(tr('OUT trebuie să fie la cel puțin 0,12 s după IN.'))
      return activate(match)
    }
    const match = beatLoop(range?.start ?? heard.currentTime,media.duration,beat,sizes[index])
    if (!match) return notify(tr('Piesa este prea scurtă pentru această buclă.'))
    activate(match)
  }
  // An active loop moves together with the track.
  function jump(index:number) {
    const time = beatJump(media.currentTime,media.duration,beat,jumps[index])
    if (time===undefined) return
    if (range) {
      const start = range.start+time-media.currentTime, end = range.end+time-media.currentTime
      if (start<0 || end>media.duration) return notify(tr('Bucla nu mai încape în piesă.'))
      setRange({...range,start,end})
    }
    notify('')
    landing.current?.leap(time)
  }
  return {points,range,pending,notice,exit,leave,cue,place,loop,jump}
}
