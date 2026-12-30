import { useMemo, useState } from 'react'
import { detectBar } from '../audio/bar.mjs'
import { retune } from '../audio/beat.mjs'
import { scaleGrid } from '../audio/gridEdit.mjs'
import type { Track } from '../sources/local'
import type { Beat, Wave } from './useWave'

// Only a tempo picks the octave of the detected grid. With an offset it replaces the grid.
export type Grid = {bpm:number,offset?:number,bar?:number}
type Choice = Grid|null|undefined

function stored(track?:Track):Grid|undefined {
  if (track?.userBpm) return {bpm:track.userBpm,offset:track.userOffset??undefined,bar:track.userBar??undefined}
}

// A bar set by hand stays. Otherwise it is looked for with the final tempo, after ÷2 and ×2.
function measured(wave:Wave):Wave {
  const {beat,peaks,bands,tones,seconds} = wave
  if (!beat || beat.bar!==undefined || !peaks || !seconds) return wave
  return {...wave,beat:{...beat,bar:detectBar({peaks,bands,tones},seconds,beat)}}
}

function useTuned(wave:Wave,track:Track|undefined,choice:Choice) {
  return useMemo(()=>{
    // Right after a load the wave can still belong to the previous track.
    const own = wave.id===track?.id ? wave : {...wave,beat:undefined}
    if (choice?.offset!==undefined) return measured({...own,beat:{bpm:choice.bpm,offset:choice.offset,bar:choice.bar}})
    const tempo = choice===null ? track?.tagBpm : choice?.bpm??track?.bpm
    return measured(tempo ? {...own,beat:retune(own.beat,tempo)} : own)
  },[wave,track,choice])
}

// Keeps the corrections per track, shared by both decks. Null returns to the detected grid.
export function useTempo(waves:Wave[],loaded:(Track|undefined)[],save:(track:Track,grid:Grid|null)=>void) {
  const [chosen,set] = useState<Record<string,Grid|null>>({})
  const saved = [useMemo(()=>stored(loaded[0]),[loaded[0]]),useMemo(()=>stored(loaded[1]),[loaded[1]])]
  const choices = loaded.map((track,i)=>track && track.id in chosen ? chosen[track.id] : saved[i])
  const tuned = [useTuned(waves[0],loaded[0],choices[0]),useTuned(waves[1],loaded[1],choices[1])]
  function choose(track:Track,grid:Grid|null) {
    set(old=>({...old,[track.id]:grid}))
    save(track,grid)
  }
  function scale(index:number,factor:number) {
    const track = loaded[index]
    const beat = tuned[index].beat
    if (!track || !beat) return
    choose(track,choices[index]?.offset===undefined ? {bpm:beat.bpm*factor} : scaleGrid(beat,factor))
  }
  function edit(index:number,beat:Beat|null) {
    const track = loaded[index]
    if (track) choose(track,beat)
  }
  return {waves:tuned,scale,edit,edited:choices.map(Boolean)}
}
