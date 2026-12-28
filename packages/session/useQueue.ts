import { useEffect, useRef, useState } from 'react'
import type { Track } from '../sources/local'
import { memory } from './memory'
import { pack, weave, type Packed } from './session'
import type { Find } from './useFinder'

const key = (track:Track)=>pack(track).id

// The Sidelist. Tracks whose source is not available wait and return to their place.
export function useQueue(find:Find,online:string[]) {
  const [queue,set] = useState<Track[]>([])
  const waiting = useRef<Packed[]>(memory.state.queue)
  const order = useRef(waiting.current.map(item=>item.id))
  useEffect(()=>{
    const away = (track:Track)=>!!track.source && !online.includes(track.source)
    if (!queue.some(away)) return
    waiting.current = [...waiting.current,...queue.filter(away).map(pack)]
    set(old=>old.filter(track=>!away(track)))
  },[online])
  useEffect(()=>{
    const found = waiting.current.map(item=>[item,find(item)] as const)
    waiting.current = found.flatMap(([item,track])=>track===undefined ? [item] : [])
    const arrivals = found.flatMap(([,track])=>track??[])
    if (arrivals.length) set(old=>weave(old,arrivals,order.current,key))
  },[find])
  useEffect(()=>{
    const saved = weave(queue.map(pack),waiting.current,order.current,item=>item.id)
    order.current = saved.map(item=>item.id)
    memory.update({queue:saved})
  },[queue])
  return [queue,set] as const
}
