import type { RefObject } from 'react'
import { alignment } from '../audio/beat.mjs'
import { settle } from '../audio/settle.mjs'
import type { Wave } from './useWave'

type Setup = {
  media:HTMLAudioElement,other:HTMLAudioElement,beat:Wave['beat'],master:Wave['beat'],duration:number,
  bars?:boolean,limit?:number,bend:(rate:number)=>void,exit:()=>void,settling:RefObject<(()=>void)|undefined>
}

// Matches tempo and beat with the other deck, for the SYNC button and for AutoMix.
// False means that the two tempos are too far apart.
export function matchBeat({media,other,beat,master,duration,bars,limit,bend,exit,settling}:Setup) {
  if (!beat || !master) return
  settling.current?.()
  const measure = ()=>alignment(beat,master,media.currentTime,other.currentTime,other.defaultPlaybackRate,bars,limit)
  const match = measure()
  if (!match) return false
  exit()
  bend(match.rate)
  // Before the start of the file there is nothing to play, so the next matching position is used.
  const time = match.time<0 ? match.time+match.step : match.time
  media.currentTime = Math.max(0,Math.min(duration,time))
  if (!media.paused && !other.paused)
    settling.current = settle(media,()=>(measure()?.time??NaN)-media.currentTime)
  return true
}
