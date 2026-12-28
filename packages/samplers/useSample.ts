import { useEffect, useRef, useState } from 'react'
import { createSample, type Sample } from '../audio/sample'
import type { Track } from '../sources/local'
import { usual, type Clip } from './clips'

export function useSample(output:AudioNode,track:Track|undefined,clip:Clip|null) {
  const {start,length,volume} = clip??usual
  const player = useRef<Sample>(undefined)
  const [playing,play] = useState(false)
  const [failed,warn] = useState(false)
  useEffect(()=>{
    warn(false)
    if (!track) return
    const sample = player.current = createSample(output,track,{start,length},wrong=>{
      play(false)
      warn(wrong)
    })
    sample.prepare()
    return ()=>{
      player.current = undefined
      sample.close()
    }
  },[output,track?.id,track?.url,track?.file])
  useEffect(()=>player.current?.tune({start,length}),[track?.id,start,length])
  useEffect(()=>player.current?.level(volume/100),[track?.id,track?.url,track?.file,volume])
  function toggle() {
    if (!player.current) return false
    if (playing) player.current.stop()
    else {
      warn(false)
      play(true)
      player.current.play()
    }
    return true
  }
  return {playing,failed,toggle,stop:()=>player.current?.stop()}
}
