import { useEffect, useRef } from 'react'
import type { Track } from '../sources/local'
import { memory } from './memory'
import type { Find } from './useFinder'
import { tr } from '../language/translate.mjs'

// Puts the saved tracks back on free decks, always paused.
export function useDecks(find:Find,loaded:(Track|undefined)[],
  load:(index:number,track:Track)=>void,warn:(text:string)=>void) {
  const pending = useRef(memory.state.decks)
  useEffect(()=>{
    const lost:string[] = []
    pending.current = pending.current.map((place,i)=>{
      if (!place || loaded[i]) return null
      const track = find(place.track)
      if (track===undefined) return place
      if (track && !track.missing) load(i,{...track,resume:place})
      else lost.push(tr('„{name}” pe {side}',{name:place.track.name,side:'AB'[i]}))
      return null
    })
    // A browser cannot reopen local files, so there is nothing to report.
    if (lost.length && window.deckforge)
      warn(tr('Nu am putut reîncărca {names}. Fișierul lipsește sau piesa a fost eliminată.',{names:lost.join(' '+tr('și')+' ')}))
  },[find,loaded])
}
