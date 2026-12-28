import { inPhase, onBeat } from '../audio/quantize.mjs'
import type { useSync } from './useSync'
import type { Wave } from './useWave'

// Where markers are placed and how a jump to them lands.
export type Landing = {snap:(time:number)=>number,land:(time:number)=>void,leap:(time:number)=>void,quantize:boolean}

export function createLanding(media:HTMLAudioElement,{fit,leap}:ReturnType<typeof useSync>,beat:Wave['beat'],quantize:boolean):Landing {
  return {
    quantize,leap,
    snap:time=>quantize ? onBeat(time,beat,media.duration) : time,
    land(time) {
      if (media.paused) return void (media.currentTime = time)
      // While SYNC joins the decks, the beat of the other one comes first.
      const joined = fit(time)
      if (joined!==time || !quantize || !beat) media.currentTime = joined
      else leap(inPhase(time,media.currentTime,beat,media.duration))
    }
  }
}
