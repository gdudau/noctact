import { useEffect, useRef, useState } from 'react'
import { rollPart } from '../audio/loops.mjs'
import type { Roll } from '../audio/roll'
import type { Wave } from './useWave'

export const rolls = [1/16,1/8,1/4,1/3,1/2,1,2,4]
export const rollNames = ['1/16','1/8','1/4','1/3','1/2','1','2','4']

// A roll lasts while its pad is held. The last pad pressed wins.
export function useRoll(media:HTMLAudioElement,node:Roll,beat:Wave['beat']) {
  const [rolling,set] = useState<number>()
  const held = useRef<number>(undefined)
  function stop() {
    if (held.current===undefined) return
    held.current = undefined
    node.stop()
    set(undefined)
  }
  useEffect(()=>{
    // The repeated sound would go on after the track itself.
    const events = ['pause','emptied','ended']
    for (const name of events) media.addEventListener(name,stop)
    return ()=>{for (const name of events) media.removeEventListener(name,stop)}
  },[media])
  function hold(index:number,down:boolean) {
    if (!down) {
      if (held.current===index) stop()
      return
    }
    if (!beat || media.paused) return
    const {length,wait} = rollPart(media.currentTime,beat,rolls[index],media.defaultPlaybackRate)
    if (!node.start(length,wait)) return stop()
    held.current = index
    set(index)
  }
  return {rolling,hold,stop}
}
