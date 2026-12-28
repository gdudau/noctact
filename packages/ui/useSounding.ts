import { useEffect, useState } from 'react'
import type { Engine } from '../audio/engine'
import { transposed } from '../audio/harmony.mjs'
import { raised } from '../audio/range'
import type { Finding } from './useFindings'

// The keys as they are heard. Without key lock a faster track also sounds higher.
export function useSounding(engine:Engine,found:Finding[],locks:boolean[]) {
  const [steps,set] = useState([0,0])
  useEffect(()=>{
    const medias = engine.channels.map(({media})=>media)
    function read() {
      // The chosen tempo, not the short corrections made by SYNC or by the jog wheel.
      const next = medias.map((media,i)=>locks[i] ? 0 : Math.round(raised(media.defaultPlaybackRate)))
      set(old=>old.every((value,i)=>value===next[i]) ? old : next)
    }
    read()
    for (const media of medias) media.addEventListener('ratechange',read)
    return ()=>{for (const media of medias) media.removeEventListener('ratechange',read)}
  },[engine,locks[0],locks[1]])
  return found.map(({musicalKey},i)=>transposed(musicalKey,steps[i]))
}
