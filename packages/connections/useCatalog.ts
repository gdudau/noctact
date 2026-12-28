import { useEffect, useRef, useState } from 'react'
import type { Order } from '../library/order'
import { connections } from './connections'
import { asTrack, message } from './model'
import { complete, join, nothing } from './pages'
import type { Session } from './store'
import type { Finding } from '../ui/useFindings'

// The catalog of a source, loaded page after page only while the source is on screen.
export function useCatalog(session:Session|undefined,analyze:boolean,remote:boolean,query:string,order:Order) {
  const {id='',connected=false} = session??{}
  const [error,warn] = useState('')
  const [busy,wait] = useState(false)
  const [revision,retry] = useState(0)
  const facts = useRef(new Map<string,Finding & {heard?:boolean}>())
  const key = JSON.stringify([id,connected,analyze,remote,query,revision,order])
  const [kept,show] = useState(()=>nothing(key))
  // A list for another search is not shown, not even until the next one arrives.
  const list = kept.key===key ? kept : nothing(key)
  const job = useRef<object>(undefined)
  // Another account or a new sign-in forgets what was measured.
  useEffect(()=>{facts.current.clear()},[id,connected])
  async function load(from:typeof list) {
    const api = connections.catalog(id)
    if (!connected || !remote || !api) return
    const turn = job.current = {}
    wait(true)
    warn('')
    try {
      const {tracks,total} = await api.list(query,from.next,order)
      if (job.current!==turn) return
      const more = tracks.map(item=>{
        const track = asTrack(id,item,analyze)
        return {...track,...facts.current.get(track.id)}
      })
      show(old=>old.key===from.key ? join(old,more,total) : old)
    } catch (e) {
      // The tracks already loaded stay on screen.
      if (job.current!==turn) return
      warn(message(e))
      void connections.verify(id)
    }
    job.current = undefined
    wait(false)
  }
  useEffect(()=>{
    const first = nothing(key)
    show(first)
    warn('')
    wait(connected && remote)
    const timer = setTimeout(()=>void load(first),query ? 300 : 0)
    return ()=>{
      clearTimeout(timer)
      job.current = undefined
    }
  },[key])
  function remember(id:string,{bpm,autoKey}:Finding) {
    if (!bpm && !autoKey) return
    const known = {...facts.current.get(id),...(bpm && {bpm}),...(autoKey && {autoKey,musicalKey:autoKey,heard:true})}
    facts.current.set(id,known)
    show(old=>({...old,tracks:old.tracks.map(t=>t.id===id?{...t,...known}:t)}))
  }
  return {session,error,busy,remember,tracks:list.tracks,total:list.total,done:complete(list),
    more() {if (!job.current && list.next && !complete(list)) void load(list)},
    refresh:()=>retry(n=>n+1)}
}
export type Source = ReturnType<typeof useCatalog>
