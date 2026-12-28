import { useEffect, useRef, useState } from 'react'
import type { Track } from '../sources/local'

// Where the track was before STOP or a jump on the waveform, or the cue that was replaced.
export type Back = {kind:'place'|'cue',time:number,resume:boolean}
const shown = 10000
const gesture = 1000

export function useBack(track:Track|undefined) {
  const [back,keep] = useState<Back>()
  const last = useRef(-Infinity)
  useEffect(()=>{
    last.current = -Infinity
    keep(undefined)
  },[track])
  useEffect(()=>{
    if (!back) return
    const timer = setTimeout(()=>keep(undefined),shown)
    return ()=>clearTimeout(timer)
  },[back])
  // A drag sends many changes. Only the place before the first one matters.
  function leave(time:number) {
    const now = performance.now()
    const same = now-last.current<gesture
    last.current = now
    if (!same) keep({kind:'place',time,resume:true})
  }
  return {back,keep,leave,drop:()=>keep(undefined)}
}
