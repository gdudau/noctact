import { useCallback, useEffect, useRef, useState } from 'react'
import { connections } from '../connections/connections'
import { asTrack } from '../connections/model'
import type { Track } from '../sources/local'
import { kit } from '../samplers/clips'
import { memory } from './memory'
import type { Packed } from './session'

// Undefined means not available yet. Null means the track no longer exists.
export type Find = (item:Packed)=>Track|null|undefined

function wanted(source:string) {
  const {decks,queue} = memory.state
  const items = [...queue,...[...decks,...kit.state.clips].flatMap(item=>item?.track??[])]
  return [...new Set(items.filter(item=>item.source===source).map(item=>item.id))]
}

export function useFinder(tracks:Track[],ready:boolean,online:string[],analyze:boolean):Find {
  const [remote,set] = useState<Record<string,Map<string,Track>>>({})
  const asked = useRef(new Map<string,object>())
  const latest = useRef({tracks,analyze})
  latest.current = {tracks,analyze}
  useEffect(()=>{
    for (const source of asked.current.keys()) if (!online.includes(source)) asked.current.delete(source)
    set(old=>Object.fromEntries(Object.entries(old).filter(([source])=>online.includes(source))))
    for (const source of online) {
      const keys = wanted(source)
      if (asked.current.has(source) || !keys.length) continue
      const turn = {}
      asked.current.set(source,turn)
      connections.catalog(source)?.recall(keys).then(items=>{
        // The source may have left and returned meanwhile.
        if (asked.current.get(source)!==turn) return
        const found = new Map(items.map(item=>[item.noteKey,asTrack(source,item,latest.current.analyze)]))
        set(old=>({...old,[source]:found}))
      }).catch(()=>{ /* The references stay saved for the next connection. */ })
    }
  },[online])
  return useCallback(item=>{
    if (item.source) return remote[item.source] && (remote[item.source].get(item.id)??null)
    return latest.current.tracks.find(track=>track.id===item.id) ?? (ready ? null : undefined)
  },[ready,remote])
}
