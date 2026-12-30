import type { AudioFile, Track } from '../sources/local'
import { useEffect, useState } from 'react'
import { detectBeat } from '../audio/beat.mjs'
import { decode } from './decode'
import { tr } from '../language/translate.mjs'

export type Beat = {bpm:number,offset:number,bar?:number}
export type Level = {loudness:number,peak:number}
export type Analysis = {peaks:Uint8Array,bands?:Uint8Array,tones?:Uint8Array,level?:Level,key?:string}
export type Wave = Partial<Analysis> & { id?:string, beat?:Beat, seconds?:number, message:string }
const empty = {message:''}
export function useWave(index:number, media:HTMLAudioElement, track?:Track) {
  const [wave,set] = useState<Wave>(empty)
  useEffect(() => {
    set(empty)
    if (!track) return
    if (track.source && !track.analyze) return
    const {file,id,source:remote} = track
    const job = new AbortController()
    let started = false
    async function run(source:AudioFile) {
      const duration = Number.isFinite(media.duration) ? media.duration : remote ? track?.duration??0 : 0
      if (started || !Number.isFinite(duration) || duration <= 0) return
      started = true
      set({message:tr('Analiză…')})
      const native = await window.deckforge?.peaks(index,id,duration).catch(() => null)
      if (job.signal.aborted) return
      const data = native ?? (remote ? undefined : await decode(source,duration,job.signal))
      if (!job.signal.aborted) set(data ? {id,...data,seconds:duration,beat:detectBeat(data.peaks,duration,data.bands),message:''} : {message:tr('Fără analiză')})
    }
    const start = () => run(file)
    media.addEventListener('loadedmetadata',start)
    media.addEventListener('durationchange',start)
    start()
    return () => {
      job.abort()
      window.deckforge?.cancel(index)
      media.removeEventListener('loadedmetadata',start)
      media.removeEventListener('durationchange',start)
    }
  },[track,index,media])
  return wave
}
