import { useContext, useEffect, useRef } from 'react'
import { onHold } from '../midi/bus'
import { Keymap, pressed } from './useKeys'

// Commands that last while a key or a pad of a controller is held, such as roll0 to roll7.
export function useHeld(side:string,name:string,count:number,hold:(index:number,down:boolean)=>void) {
  const layout = useContext(Keymap)
  const latest = useRef(hold)
  latest.current = hold
  useEffect(()=>{
    const keys = new Map<string,number>()
    function down(e:KeyboardEvent) {
      const action = pressed(layout,e)
      if (!action?.startsWith(side+name) || e.shiftKey) return
      e.preventDefault()
      if (e.repeat) return
      const index = Number(action.slice(1+name.length))
      keys.set(e.code,index)
      latest.current(index,true)
    }
    function up(e:KeyboardEvent) {
      const index = keys.get(e.code)
      if (index===undefined) return
      keys.delete(e.code)
      latest.current(index,false)
    }
    // Outside the window the release of the key is never seen.
    function leave() {
      for (const index of keys.values()) latest.current(index,false)
      keys.clear()
    }
    window.addEventListener('keydown',down)
    window.addEventListener('keyup',up)
    window.addEventListener('blur',leave)
    return ()=>{
      leave()
      window.removeEventListener('keydown',down)
      window.removeEventListener('keyup',up)
      window.removeEventListener('blur',leave)
    }
  },[layout,side,name])
  useEffect(()=>{
    const ends = Array.from({length:count},(_,i)=>onHold(side+name+i,on=>latest.current(i,on)))
    return ()=>ends.forEach(end=>end())
  },[side,name,count])
}
