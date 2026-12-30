import type { AudioFile, Track } from '../sources/local'
import { useEffect, useMemo, useRef } from 'react'
import { createPlatterSound, type Piece } from '../audio/platterSound'
import { scratchGrain } from '../audio/scratch.mjs'

const desktopRate = 24000

// In a browser the whole track is decoded at the first touch, so it has limits.
let queue:Promise<unknown> = Promise.resolve()
function whole(file:AudioFile,duration:number) {
  if (duration>600 || file.size>64*1024*1024) return
  const job = queue.then(async()=>{
    const audio = await new OfflineAudioContext(1,1,16000).decodeAudioData(await file.arrayBuffer())
    return {from:0,rate:16000,data:audio.getChannelData(0).slice()} as Piece
  })
  queue = job.catch(()=>{})
  return job
}

export function useScratch(index:number,track:Track|undefined,duration:number,output:AudioNode,on:boolean) {
  const active = useRef(new Set<AudioBufferSourceNode>())
  const sound = useMemo(()=>{
    const desktop = window.deckforge
    let decoded:Promise<Piece>|undefined
    return createPlatterSound(async from=>{
      if (!track) return
      if (!desktop?.sound) return decoded ??= whole(track.file,duration)
      const bytes = await desktop.sound(index,track.id,from)
      return bytes ? {from,rate:desktopRate,data:new Int16Array(bytes.slice().buffer)} : undefined
    })
  },[index,track,duration])
  function stop() {
    for (const grain of active.current) grain.stop()
    active.current.clear()
  }
  useEffect(()=>stop,[track])
  function play(position:number,velocity:number) {
    const piece = on ? sound.near(position,duration) : undefined
    const grain = piece && scratchGrain(output.context,output,piece,position,velocity)
    if (!grain) return
    active.current.add(grain)
    grain.onended = ()=>active.current.delete(grain)
  }
  return {on,play,stop,start(position:number) {
    if (!on) return
    void (output.context as AudioContext).resume()
    sound.near(position,duration)
  }}
}
