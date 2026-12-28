import { useEffect, useMemo, useRef } from 'react'
import { createHand, turn } from '../audio/hand'
import { createNudge } from '../audio/nudge'
import { useHold, useTurn } from '../midi/useControl'
import type { useScratch } from './useScratch'

const still = 120

// The mouse and the jog wheel move the same platter. The wheel scratches while its top is touched.
// A controller without a touch sensor scratches whenever SCRATCH is on, until the wheel stops.
export function useJog(id:string,media:HTMLAudioElement,track:unknown,duration:number,
  scratch:ReturnType<typeof useScratch>,interrupt:(nudged?:boolean)=>void) {
  const latest = useRef({scratch,duration})
  latest.current = {scratch,duration}
  const nudge = useMemo(()=>createNudge(media),[media])
  const hand = useMemo(()=>createHand(media,()=>latest.current.duration,()=>latest.current.scratch),[media])
  const sensor = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(()=>()=>{
    clearTimeout(timer.current)
    hand.drop()
  },[hand,track])
  useHold(id+'touch',down=>{
    sensor.current = true
    clearTimeout(timer.current)
    if (!down) return hand.end()
    interrupt()
    hand.begin()
  })
  useTurn(id+'jog',turns=>{
    const free = !sensor.current && latest.current.scratch.on
    if (free && !hand.held()) {
      interrupt()
      hand.begin()
    }
    if (!hand.held()) {
      interrupt(!media.paused)
      return nudge(turns)
    }
    hand.move(turns*turn)
    if (!free) return
    clearTimeout(timer.current)
    timer.current = setTimeout(hand.end,still)
  })
  return hand
}
