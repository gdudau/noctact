import { useEffect, useState } from 'react'
import type { Engine } from '../audio/engine'

// The decks that refuse a load now, followed so the load buttons can show it before they are pressed.
export function useHeld({channels}:Engine,blocked:(index:number)=>boolean,protect:boolean) {
  const [held,set] = useState([false,false])
  useEffect(()=>{
    const check = ()=>set(old=>{
      const next = channels.map((_,i)=>blocked(i))
      return next.every((value,i)=>value===old[i]) ? old : next
    })
    check()
    const events = ['play','pause','ended','emptied']
    for (const {media} of channels) for (const name of events) media.addEventListener(name,check)
    return ()=>{for (const {media} of channels) for (const name of events) media.removeEventListener(name,check)}
  },[channels,protect])
  return held
}
