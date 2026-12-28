import { useCallback, useEffect, useRef } from 'react'
import type { Engine } from '../audio/engine'
import type { State } from '../extension-sdk'
import { memory } from '../session/memory'
import { usual } from '../session/session'
import type { Track } from '../sources/local'
import type { Finding } from '../ui/useFindings'
import { changes } from './changes'

const calm = 250

// Describes decks and mixer for extensions. The host decides who may see what.
export function useStage(engine:Engine,loaded:(Track|undefined)[],found:Finding[]) {
  const latest = useRef({loaded,found})
  latest.current = {loaded,found}
  const snapshot = useCallback(():State=>{
    const {A,B,cross,master} = {...usual,...memory.state.levels}
    return {
      decks:engine.channels.map(({media},i)=>{
        const track = latest.current.loaded[i]
        const {bpm,musicalKey} = latest.current.found[i]
        const rate = media.defaultPlaybackRate
        return {
          id:track?.id,bpm:bpm ? bpm*rate : null,rate,playing:!media.paused,position:media.currentTime,
          duration:Number.isFinite(media.duration) ? media.duration : track?.duration??null,
          track:track ? {title:track.name,artist:track.artist??null,album:track.album??null,key:musicalKey??null} : null
        }
      }),
      mixer:{crossfader:cross,volumes:[A,B],master}
    }
  },[engine])
  const sent = useRef<State>(undefined)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const notice = useCallback(()=>{
    const api = window.deckforge?.extensions
    if (!api) return
    timer.current ??= setTimeout(()=>{
      timer.current = undefined
      const now = snapshot()
      const list = changes(sent.current,now)
      if (list.length) api.emit(list,now)
      sent.current = now
    },calm)
  },[snapshot])
  useEffect(notice,[loaded[0]?.id,loaded[1]?.id,found])
  useEffect(()=>{
    const names = ['play','pause','ratechange']
    const stop = memory.watch(notice)
    for (const {media} of engine.channels) names.forEach(name=>media.addEventListener(name,notice))
    return ()=>{
      stop()
      clearTimeout(timer.current)
      timer.current = undefined
      for (const {media} of engine.channels) names.forEach(name=>media.removeEventListener(name,notice))
    }
  },[engine,notice])
  return snapshot
}
