import { useEffect, useRef, useState } from 'react'
import type { Order } from '../library/order'
import type { Track } from '../sources/local'
import { connections } from './connections'
import { asTrack, message } from './model'
import type { Session } from './store'
import type { Finding } from '../ui/useFindings'

// One page of the catalog of a source, loaded only while the source is on screen.
export function useCatalog(session:Session|undefined,analyze:boolean,remote:boolean,query:string,order:Order) {
  const {id='',connected=false} = session??{}
  const [error,warn] = useState('')
  const [busy,wait] = useState(false)
  const [tracks,show] = useState<Track[]>([])
  const [total,count] = useState(0)
  const [offset,page] = useState(0)
  const [revision,retry] = useState(0)
  const facts = useRef(new Map<string,Finding & {heard?:boolean}>())
  const [result,mark] = useState('')
  const key = JSON.stringify([id,query,offset,revision,order])
  // Another account or a new sign-in starts from the first page.
  useEffect(()=>{
    show([])
    mark('')
    count(0)
    page(0)
    facts.current.clear()
  },[id,connected])
  useEffect(()=>{
    const api = connections.catalog(id)
    if (!connected || !remote || !api) return
    let cancelled = false
    wait(true)
    warn('')
    const timer = setTimeout(async()=>{
      try {
        const data = await api.list(query,offset,order)
        if (cancelled) return
        show(data.tracks.map(item=>{
          const track = asTrack(id,item,analyze)
          return {...track,...facts.current.get(track.id)}
        }))
        count(data.total)
        mark(key)
      } catch (e) {
        if (cancelled) return
        warn(message(e))
        show([])
        count(0)
        void connections.verify(id)
      } finally {if (!cancelled) wait(false)}
    },query?300:0)
    return ()=>{cancelled=true;clearTimeout(timer)}
  },[id,connected,analyze,remote,query,offset,key,order])
  function remember(id:string,{bpm,autoKey}:Finding) {
    if (!bpm && !autoKey) return
    const known = {...facts.current.get(id),...(bpm && {bpm}),...(autoKey && {autoKey,musicalKey:autoKey,heard:true})}
    facts.current.set(id,known)
    show(old=>old.map(t=>t.id===id?{...t,...known}:t))
  }
  return {session,offset,page,total,error,busy,remember,
    tracks:result===key ? tracks : [],refresh:()=>retry(n=>n+1)}
}
export type Source = ReturnType<typeof useCatalog>
