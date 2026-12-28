import { useEffect, useMemo, useRef, useState } from 'react'
import { pack } from '../session/session'
import type { Find } from '../session/useFinder'
import type { Track } from '../sources/local'
import { kit, usual, type Clip } from './clips'

// The saved pads, together with the tracks that can be played now.
export function useClips(find:Find,online:string[]) {
  const [state,set] = useState(kit.state)
  // A remote track assigned now was not among those asked for when its server connected.
  const known = useRef(new Map<string,Track>())
  useEffect(()=>{
    for (const [id,{source}] of known.current) if (!online.includes(source!)) known.current.delete(id)
  },[online])
  const tracks = useMemo(()=>state.clips.map(clip=>{
    if (!clip) return
    const {source,id} = clip.track
    if (source && !online.includes(source)) return
    return find(clip.track) ?? (source ? known.current.get(id) : undefined)
  }),[state.clips,find,online])
  // Several messages of a controller may arrive before the next render, so the saved state is the one changed.
  function save(patch:Partial<typeof state>) {
    kit.save({...kit.state,...patch})
    set(kit.state)
  }
  const put = (index:number,clip:Clip|null)=>save({clips:kit.state.clips.map((old,i)=>i===index ? clip : old)})
  return {
    ...state,tracks,
    setVolume:(volume:number)=>save({volume}),
    clear:(index:number)=>put(index,null),
    change(index:number,patch:Partial<Omit<Clip,'track'>>) {
      const old = kit.state.clips[index]
      if (old) put(index,{...old,...patch})
    },
    // Another track in the same pad keeps its volume and length.
    assign(index:number,track:Track) {
      const packed = pack(track)
      if (track.source) known.current.set(packed.id,track)
      put(index,{...usual,...kit.state.clips[index],start:0,track:packed})
    }
  }
}
export type Clips = ReturnType<typeof useClips>
