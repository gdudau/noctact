import { useEffect, useRef, useState } from 'react'
import { autoGain } from '../audio/loudness.mjs'
import type { Engine } from '../audio/engine'
import type { Track } from '../sources/local'
import type { Level, Wave } from './useWave'

export type Gains = {values:number[],neutral:number[],adjust:(index:number,value:number)=>void}

function stored(track:Track):Level|undefined {
  const {loudness,peak} = track
  if (typeof loudness==='number' && typeof peak==='number') return {loudness,peak}
}

// Sets the gain once per loaded track. After a manual change the knob belongs to the user.
export function useGain(engine:Engine,loaded:(Track|undefined)[],waves:Wave[],auto:boolean):Gains {
  const [values,set] = useState([0,0])
  const known = useRef(new Map<string,Level>())
  const touched = useRef<(Track|undefined)[]>([])
  const neutral = loaded.map((track,i)=>{
    if (!auto || !track) return 0
    const wave = waves[i]
    if (wave.id===track.id && wave.level) known.current.set(track.id,wave.level)
    return autoGain(known.current.get(track.id)??stored(track))
  })
  function apply(index:number,value:number,gentle:boolean) {
    engine.trim(index,value,gentle)
    set(old=>old.map((v,i)=>i===index?value:v))
  }
  function follow(index:number) {
    const track = loaded[index]
    if (!auto || !track || touched.current[index]===track) return
    // The analysis may finish after playback starts. A slow change avoids an audible step.
    apply(index,neutral[index],!engine.channels[index].media.paused)
  }
  useEffect(()=>follow(0),[loaded[0],neutral[0],auto])
  useEffect(()=>follow(1),[loaded[1],neutral[1],auto])
  function adjust(index:number,value:number) {
    touched.current[index] = value===neutral[index] ? undefined : loaded[index]
    apply(index,value,false)
  }
  return {values,neutral,adjust}
}
