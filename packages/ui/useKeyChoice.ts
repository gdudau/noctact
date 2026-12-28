import { useState, type RefObject } from 'react'
import { memberId } from '../library/members'
import { withKeys } from '../library/keys'
import type { Playlist } from '../sources/desktop'
import type { Track } from '../sources/local'
import { tr } from '../language/translate.mjs'

// Keys chosen since the start, by stable id. They also reach the copies that are already on a deck.
export type Choices = Record<string,string|null>

export function useKeyChoice(catalog:RefObject<Map<string,Track>>,publish:()=>void,
  {lists,setLists,warn}:{lists:Playlist[],setLists:(lists:Playlist[])=>void,warn:(text:string)=>void}) {
  const [choices,set] = useState<Choices>({})
  async function chooseKey(track:Track,userKey:string|null) {
    const id = memberId(track)
    const desktop = window.deckforge
    set(old=>({...old,[id]:userKey}))
    try {
      if (track.source) {
        // Without a playlist there is no place to keep it, so it lasts until the application closes.
        if (desktop && lists.some(list=>list.tracks.includes(id))) setLists(await desktop.guestKey(id,userKey))
        return
      }
      const item = catalog.current.get(id)
      if (!item) return
      catalog.current.set(id,withKeys(item,{userKey}))
      publish()
      await desktop?.key(id,userKey)
    } catch {warn(tr('Nu am putut salva tonalitatea în SQLite.'))}
  }
  return {choices,chooseKey}
}
