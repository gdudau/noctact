import { useEffect, useState } from 'react'
import type { State } from '../extension-sdk'

export type Heard = {index:number,rate:number}
const pace = 500
// In the middle of a transition the answer stays, so the list does not jump between the decks.
const middle = .25

export function heardDeck({decks,mixer}:State,before:number) {
  const loaded = [0,1].filter(i=>decks[i].id)
  const playing = loaded.filter(i=>decks[i].playing)
  const among = playing.length ? playing : loaded
  if (among.length<2) return among[0]
  if (!playing.length || Math.abs(mixer.crossfader)<middle) return among.includes(before) ? before : among[0]
  return mixer.crossfader>0 ? 1 : 0
}

// Follows the deck that the audience hears. It works only while a component uses it.
export function useHeard(snapshot:()=>State) {
  const [heard,set] = useState<Heard>()
  useEffect(()=>{
    function read() {
      const state = snapshot()
      set(old=>{
        const index = heardDeck(state,old?.index??0)
        if (index===undefined) return
        // Small corrections of tempo do not change the choice.
        const rate = Math.round(state.decks[index].rate*1000)/1000
        return old?.index===index && old.rate===rate ? old : {index,rate}
      })
    }
    read()
    const timer = setInterval(read,pace)
    return ()=>clearInterval(timer)
  },[snapshot])
  return heard
}
