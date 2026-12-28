import { useEffect } from 'react'
import type { Engine } from '../audio/engine'

// Electron turns this event into its own dialog. Browsers show their standard one.
export function useUnloadGuard(engine:Engine) {
  useEffect(()=>{
    function ask(e:BeforeUnloadEvent) {
      if (engine.channels.some(({media})=>!media.paused)) e.preventDefault()
    }
    window.addEventListener('beforeunload',ask)
    return ()=>window.removeEventListener('beforeunload',ask)
  },[engine])
}
