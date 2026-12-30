import { useEffect } from 'react'
import type { Engine } from '../audio/engine'

// Android stops an application that looks idle. While a deck plays, it is told not to.
// The analysis in the background also slows down.
export function useAwake({channels}:Engine) {
  useEffect(()=>{
    const tell = window.deckforge?.playing
    if (!tell) return
    let sounding = false
    const check = ()=>{
      const now = channels.some(({media})=>!media.paused)
      if (now!==sounding) tell(sounding = now)
    }
    const events = ['play','pause','ended','emptied']
    for (const {media} of channels) for (const name of events) media.addEventListener(name,check)
    return ()=>{for (const {media} of channels) for (const name of events) media.removeEventListener(name,check)}
  },[channels])
}
