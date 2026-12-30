import { useEffect, useRef } from 'react'
import { bus, expose, onHold, onTurn, setLight } from './bus'

export const requestMidi = ()=>globalThis.window?.deckforge?.midi ?? (typeof navigator!=='undefined' && navigator.requestMIDIAccess
  ? ()=>navigator.requestMIDIAccess() : undefined)

// Offers a value from the interface to the controllers, under the id from targets.ts.
export function useControl(id:string,{value,min,max,step,change,touch}:{
  value:number,min:number,max:number,step:number,change:(value:number)=>void,touch?:()=>void
}) {
  const latest = useRef({value,change})
  latest.current = {value,change}
  useEffect(()=>expose(id,{min,max,touch,
    read:()=>latest.current.value,
    write(raw) {
      const next = +(Math.round(raw/step)*step).toFixed(5)
      if (next===latest.current.value) return
      // Several messages may arrive before the next render.
      latest.current.value = next
      latest.current.change(next)
    }
  }),[id,min,max,step,touch])
}

export function useTurn(id:string,turn:(steps:number)=>void) {
  const latest = useRef(turn)
  latest.current = turn
  useEffect(()=>onTurn(id,steps=>latest.current(steps)),[id])
}

export function useHold(id:string,hold:(down:boolean)=>void) {
  const latest = useRef(hold)
  latest.current = hold
  useEffect(()=>onHold(id,down=>latest.current(down)),[id])
}

// Buttons on the controller show the same state as those on the screen.
export function useLights(side:string,states:Record<string,boolean>) {
  useEffect(()=>{for (const [id,on] of Object.entries(states)) setLight(side+id,on)})
}

// A browse wheel repeats the command for the next or previous track.
export function useScroll() {
  useTurn('Lscroll',steps=>{
    for (let i=0;i<Math.min(8,Math.abs(steps));i++) bus.trigger(steps>0 ? 'Lnext' : 'Lprev')
  })
}
