import { useEffect, useState } from 'react'
import { memory } from './memory'
import { usual, type Level } from './session'

// A volume that starts where it was left. The engine receives the value once at the start.
export function useLevel(key:Level,apply:(value:number)=>void) {
  const [value,set] = useState(()=>memory.state.levels[key]??usual[key])
  useEffect(()=>apply(value),[])
  // Shows and saves a value that the engine already has.
  function follow(next:number) {
    set(next)
    memory.level(key,next)
  }
  function move(next:number) {
    apply(next)
    follow(next)
  }
  return [value,move,follow] as const
}
