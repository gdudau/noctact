import { useEffect, useRef } from 'react'
import type { Track } from '../sources/local'
import { memory } from './memory'
import { pack, type Place } from './session'

const interval = 3000

// Until a track was loaded here, the saved place still waits for its source.
export function useKeepDeck(index:number,media:HTMLMediaElement,track:Track|undefined,
  {cue,rate,repeat}:{cue?:number,rate:number,repeat:boolean}) {
  const used = useRef(false)
  useEffect(()=>{
    if (!track) {
      if (used.current) memory.deck(index,null)
      return
    }
    used.current = true
    function save() {
      const waiting:Place|undefined = media.readyState<1 ? track!.resume : undefined
      memory.deck(index,{track:pack(track!),time:waiting?.time??media.currentTime,
        rate,cue:cue??null,repeat})
    }
    function leave() {
      save()
      memory.flush()
    }
    save()
    const timer = setInterval(()=>{if (!media.paused) save()},interval)
    media.addEventListener('pause',save)
    media.addEventListener('seeked',save)
    window.addEventListener('pagehide',leave)
    return ()=>{
      clearInterval(timer)
      media.removeEventListener('pause',save)
      media.removeEventListener('seeked',save)
      window.removeEventListener('pagehide',leave)
    }
  },[index,media,track,cue,rate,repeat])
}
