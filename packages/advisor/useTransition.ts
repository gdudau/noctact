import { useEffect, useMemo, useState } from 'react'
import type { Engine } from '../audio/engine'
import { edges } from '../automix/plan'
import type { Track } from '../sources/local'
import { useParts } from '../ui/useOffers'
import type { Wave } from '../ui/useWave'
import { advise, type Advice } from './transition'

const pace = 250
export type Ready = Advice & {to:number,bars:number}

// Follows the playing deck while the other one waits with a track.
export function useTransition(engine:Engine,loaded:(Track|undefined)[],waves:Wave[],beats:number,asleep:boolean) {
  const parts = [useParts(waves[0]),useParts(waves[1])]
  const limits = [useLimits(waves[0]),useLimits(waves[1])]
  const [ready,set] = useState<Ready>()
  useEffect(()=>{
    if (asleep || !loaded[0] || !loaded[1]) return set(undefined)
    function read():Ready|undefined {
      const media = engine.channels.map(channel=>channel.media)
      const from = media[0].paused ? 1 : 0, to = 1-from
      if (media[from].paused || !media[to].paused || media[from].loop || !limits[0] || !limits[1]) return
      // A deck that plays only in the headphones is not leaving.
      if (engine.glide.read().position*(from ? 1 : -1)<-.95) return
      const beat = waves[from].beat, time = media[from].currentTime
      const advice = advise({beat,rate:media[from].defaultPlaybackRate,duration:media[from].duration,parts:parts[from],end:limits[from]!.end,time},
        {beat:waves[to].beat,duration:media[to].duration,parts:parts[to],start:limits[to]!.start,time:media[to].currentTime},beats)
      return advice && beat && {...advice,to,bars:Math.ceil((advice.start-time)*beat.bpm/240)}
    }
    const update = ()=>set(old=>{
      const next = read()
      return old && next && (Object.keys(next) as (keyof Ready)[]).every(key=>old[key]===next[key]) ? old : next
    })
    update()
    const timer = setInterval(update,pace)
    return ()=>clearInterval(timer)
  },[engine,loaded[0]?.id,loaded[1]?.id,...waves,...parts,...limits,beats,asleep])
  return ready
}

function useLimits({peaks,seconds}:Wave) {
  return useMemo(()=>peaks && seconds ? edges(peaks,seconds) : undefined,[peaks,seconds])
}
