import { useEffect, useState, type RefObject } from 'react'
import type { Track } from '../sources/local'
import { useKeepDeck } from '../session/useKeepDeck'
import { connections } from '../connections/connections'
import type { Landing } from './landing'
import { askCheck } from './useUpkeep'
import { tr } from '../language/translate.mjs'

const shown = 10000

// Follows the media element of one deck and starts every track from a clean state.
export function useDeckMedia(index:number,media:HTMLAudioElement,track:Track|undefined,
  settling:RefObject<(()=>void)|undefined>) {
  const [playing,setPlaying] = useState(false)
  const [duration,setDuration] = useState(0)
  const [time,setTime] = useState(0)
  const [rate,setRate] = useState(1)
  const [repeat,setRepeat] = useState(false)
  const [error,setError] = useState('')
  const [cue,setCue] = useState<number>()
  const bend = (value:number)=>setRate(media.defaultPlaybackRate = media.playbackRate = value)
  useEffect(()=>{
    let resume = track?.resume
    settling.current?.()
    setCue(resume?.cue??undefined)
    setTime(resume?.time??0)
    setDuration(0)
    setError('')
    setPlaying(false)
    if (resume) {
      bend(resume.rate)
      setRepeat(media.loop = resume.repeat)
    }
    const updateDuration = ()=>{
      setDuration(Number.isFinite(media.duration) ? media.duration : track?.source ? track.duration??0 : 0)
    }
    media.ondurationchange = updateDuration
    media.onloadedmetadata = ()=>{
      updateDuration()
      media.playbackRate = media.defaultPlaybackRate
      if (resume) media.currentTime = resume.time
      resume = undefined
    }
    media.ontimeupdate = ()=>setTime(media.currentTime)
    media.onseeking = ()=>setTime(media.currentTime)
    media.onplaying = ()=>setPlaying(true)
    media.onpause = ()=>setPlaying(false)
    media.onerror = ()=>{
      if (track && !track.source) askCheck()
      setError(track?.source?tr('{name} indisponibil sau format incompatibil. Verifică sesiunea.',{name:connections.name(track.source)}):tr('Format incompatibil sau fișier inaccesibil'))
    }
    if (media.error) media.onerror(new Event('error'))
    else if (media.readyState>=1) media.onloadedmetadata(new Event('loadedmetadata'))
  },[media,track])
  // A file that cannot be played keeps its message. The others leave by themselves.
  useEffect(()=>{
    if (!error || media.error) return
    const timer = setTimeout(()=>setError(''),shown)
    return ()=>clearTimeout(timer)
  },[error,media])
  useKeepDeck(index,media,track,{cue,rate,repeat})
  // While playing it returns to the cue, on pause it puts the cue here. At the very start there is nothing new to mark.
  // Answers with the cue that was replaced or erased.
  function mark(erase:boolean,{snap,land}:Pick<Landing,'snap'|'land'>) {
    const here = media.currentTime
    const moves = media.paused && here>.05 && cue!==undefined && Math.abs(here-cue)>.05
    if (!erase && cue!==undefined && !moves) return void land(cue)
    setCue(erase ? undefined : snap(here))
    return cue
  }
  return {playing,duration,time,rate,bend,repeat,setRepeat,error,setError,cue,setCue,mark}
}
