import { createContext, useMemo, useState, type RefObject } from 'react'
import { tr } from '../language/translate.mjs'
import type { Playlist } from '../sources/desktop'
import type { Track } from '../sources/local'
import { memberId } from './members'
import { marked, tagged, tags } from './tags.mjs'

export type Masks = ReadonlyMap<string,number|null>
export type Tagging = {names:string[],masks:Masks,tag:(tracks:Track[],slot:number)=>Promise<void>,rename:(slot:number,name:string)=>Promise<void>}
const blank = tags.map(()=>'')
export const Tags = createContext<Tagging>({names:blank,masks:new Map(),tag:async()=>{},rename:async()=>{}})
export const tagName = (names:string[],slot:number)=>names[slot]||tr(tags[slot][1])

// Like the rating, the labels of server tracks live in the playlists that hold them, or until the application closes.
export function useTags(catalog:RefObject<Map<string,Track>>,publish:()=>void,
  {lists,setLists,warn}:{lists:Playlist[],setLists:(lists:Playlist[])=>void,warn:(text:string)=>void}) {
  const [names,setNames] = useState(blank)
  const [chosen,set] = useState<Masks>(new Map())
  const masks = useMemo<Masks>(()=>new Map([
    ...lists.flatMap(list=>list.guests).map(guest=>[guest.key,guest.tags] as const),...chosen]),[lists,chosen])
  const failed = ()=>warn(tr('Nu am putut salva etichetele în SQLite.'))
  // A label that only some of the tracks have is given to all of them.
  async function tag(tracks:Track[],slot:number) {
    const on = !tracks.every(track=>tagged(track.tags,slot))
    const next = tracks.map(track=>[memberId(track),marked(track.tags,slot,on),!!track.source] as const)
    set(old=>new Map([...old,...next.flatMap(([id,mask,remote])=>remote ? [[id,mask] as const] : [])]))
    for (const [id,mask] of next) {
      const item = catalog.current.get(id)
      if (item) catalog.current.set(id,{...item,tags:mask})
    }
    publish()
    try {
      const lists = await window.deckforge?.tag(next.map(([id])=>id),slot,on)
      if (lists) setLists(lists)
    } catch {failed()}
  }
  async function rename(slot:number,name:string) {
    const text = name.trim()
    if (text===names[slot]) return
    setNames(old=>old.map((item,i)=>i===slot ? text : item))
    await window.deckforge?.nameTag(slot,text).catch(failed)
  }
  return {tagging:{names,masks,tag,rename},setNames}
}
