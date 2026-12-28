import { useCallback, useEffect, useRef, useState } from 'react'
import { connections } from '../connections/connections'
import { asTrack } from '../connections/model'
import type { Session } from '../connections/store'
import type { Guest, Playlist } from '../sources/desktop'
import { visitor, type Answer } from './members'

const most = 600

// Looks up the remote tracks of the open playlist. They are asked for again whenever the playlist is opened.
export function useGuests(list:Playlist|undefined,sessions:Session[],analyze:boolean) {
  const [answers,set] = useState<ReadonlyMap<string,Answer>>(new Map())
  const live = sessions.filter(item=>item.connected && item.scope).map(({id,scope})=>id+' '+scope).join('\n')
  const homes = live ? live.split('\n').map(line=>line.split(' ')) : []
  const home = (key:string)=>homes.find(([,scope])=>key.startsWith(scope+':'))?.[0]
  const asked = useRef(new Set<string>())
  const round = useRef({})
  useEffect(()=>{
    // Old addresses stop working with their session.
    round.current = {}
    set(new Map())
  },[live])
  useEffect(()=>{asked.current = new Set()},[list?.id,live])
  useEffect(()=>{
    const turn = round.current
    const wanted = new Map<string,string[]>()
    for (const {key} of list?.guests??[]) {
      const id = home(key)
      if (!id || asked.current.has(key)) continue
      asked.current.add(key)
      wanted.set(id,[...wanted.get(id)??[],key])
    }
    const settle = (keys:string[],answer:(key:string)=>Answer)=>{
      if (round.current===turn) set(old=>new Map([...old,...keys.map(key=>[key,answer(key)] as const)]))
    }
    for (const [id,keys] of wanted) {
      for (let i=0;i<keys.length;i+=most) {
        const part = keys.slice(i,i+most)
        connections.catalog(id)?.recall(part).then(items=>{
          const found = new Map(items.map(item=>[item.noteKey,asTrack(id,item,analyze)]))
          settle(part,key=>found.get(key)??'gone')
        }).catch(()=>{
          // A failed request says nothing about the tracks.
          settle(part,()=>'offline')
          void connections.verify(id)
        })
      }
    }
  },[list,live])
  return useCallback((guest:Guest)=>visitor(guest,home(guest.key) ? answers.get(guest.key) : 'offline'),[answers,live])
}
