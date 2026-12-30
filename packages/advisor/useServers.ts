import { useEffect, useMemo, useState } from 'react'
import type { Session } from '../connections/store'
import type { Guest } from '../sources/desktop'
import type { Ratings } from '../ui/useRating'
import type { Choices } from '../ui/useKeyChoice'
import { known } from './far'

// The background analysis finds a track every second or so. The list must not move that often under the finger.
const pace = 15000

// The analyzed tracks of every connected server. They are read again when moment changes, because the decks also learn.
export function useServers(sessions:Session[],guests:Guest[],choices:Choices,ratings:Ratings,moment:unknown) {
  const [rows,set] = useState<ReadonlyMap<string,Guest>>(new Map())
  const live = [...new Set(sessions.flatMap(({connected,scope})=>connected && scope ? scope : []))].join('\n')
  const scopes = useMemo(()=>live ? live.split('\n') : [],[live])
  // The account whose tracks are all here. Before that, an empty answer means nothing.
  const [read,finish] = useState('')
  const merge = (items:Guest[])=>{if (items.length) set(old=>new Map([...old,...items.map(item=>[item.key,item] as const)]))}
  useEffect(()=>{
    let open = true
    void Promise.allSettled(scopes.map(async scope=>{
      const items = await window.deckforge?.distant(scope)
      if (open && items) merge(items)
    })).then(()=>{if (open) finish(live)})
    return ()=>{open = false}
  },[scopes,moment])
  useEffect(()=>{
    let news:Guest[] = []
    const leave = window.deckforge?.onSurvey?.(({rows})=>{news.push(...rows)})
    const timer = setInterval(()=>merge(news.splice(0)),pace)
    return ()=>{
      leave?.()
      clearInterval(timer)
    }
  },[])
  const far = useMemo(()=>known(rows.values(),guests,scopes,choices,ratings),[rows,guests,scopes,choices,ratings])
  return {far,connected:!!scopes.length,ready:read===live}
}
