import { useEffect, useMemo, useState } from 'react'
import { proposals, sections } from '../audio/sections.mjs'
import { colors, type usePads } from './usePads'
import type { Track } from '../sources/local'
import type { Wave } from './useWave'
import { word } from '../language/translate.mjs'

export type Offer = {time:number,name:string,brief:string}
const names = {
  start:{name:word('Prima bătaie'),brief:word('Start')},
  full:{name:word('Intrarea completă'),brief:word('Plin')},
  pause:{name:word('Începutul pauzei'),brief:word('Break')},
  return:{name:word('Revenirea după pauză'),brief:word('Revine')},
  outro:{name:word('Începutul ieșirii'),brief:word('Ieșire')}
}

export function useParts({peaks,bands,seconds=0,beat}:Wave) {
  const {bpm,offset,bar} = beat??{}
  return useMemo(()=>peaks && bands && bpm && offset!==undefined ? sections(peaks,bands,seconds,{bpm,offset,bar}) : [],
    [peaks,bands,seconds,bpm,offset,bar])
}

// The parts of the track and the Hot Cues they suggest. Nothing is saved before the person accepts it.
export function useOffers(track:Track|undefined,wave:Wave,pads:ReturnType<typeof usePads>) {
  const {beat} = wave
  const parts = useParts(wave)
  // Each offer keeps its pad until it is answered, so nothing moves under the finger.
  const [offered,offer] = useState<(Offer|undefined)[]>([])
  useEffect(()=>offer([]),[track?.id,parts])
  const {points,place} = pads
  const near = 60/(beat?.bpm??120)
  const free = colors.flatMap((_,i)=>points[i]===undefined ? [i] : [])
  // A place that already has a Hot Cue is not offered again.
  const fresh = useMemo(()=>beat ? proposals(parts,beat) : [],[parts])
    .filter(({time})=>!points.some(point=>point!==undefined && Math.abs(point-time)<near))
  const slots = colors.map((_,i)=>points[i]===undefined ? offered[i] : undefined)
  const leave = (slot:number)=>offer(old=>old.map((item,i)=>i===slot ? undefined : item))
  return {
    parts,slots,waiting:slots.some(Boolean),
    // Without an empty pad there is no place for them.
    possible:!!fresh.length && !!free.length,
    open() {
      const next:(Offer|undefined)[] = colors.map(()=>undefined)
      fresh.slice(0,free.length).forEach(({time,kind},i)=>{next[free[i]] = {time,...names[kind]}})
      offer(next)
    },
    close:()=>offer([]),
    accept() {
      slots.forEach((item,i)=>{if (item) place(i,item.time)})
      offer([])
    },
    // True when the pad had an offer, so it does nothing else.
    answer(i:number,erase:boolean) {
      const item = slots[i]
      if (!item) return false
      if (!erase) place(i,item.time)
      leave(i)
      return true
    }
  }
}
