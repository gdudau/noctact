import { useEffect, useRef, type PointerEvent, type RefObject } from 'react'
import { advance, fineness, notches, read, type Scale } from './relative'

type Options = {
  value:number,scale:Scale,change:(value:number)=>void,
  travel:(dx:number,dy:number)=>number,overrun?:boolean,notch?:number
}

// Pointer control by distance. A press alone never changes the value.
export function useRelative(ref:RefObject<HTMLElement|null>,options:Options) {
  const latest = useRef(options)
  latest.current = options
  const raw = useRef(options.value)
  const sent = useRef(options.value)
  // Each control follows its own finger, so two of them can move at the same time.
  const last = useRef<{x:number,y:number,pointer:number}>(undefined)
  function adopt() {
    raw.current = sent.current = latest.current.value
  }
  function move(delta:number,fine:boolean) {
    const {scale,change,overrun=false} = latest.current
    raw.current = advance(raw.current,delta*(fine?fineness:1),scale,overrun)
    const next = read(raw.current,scale,fine)
    if (next===sent.current) return
    sent.current = next
    change(next)
  }
  useEffect(()=>{
    const element = ref.current
    if (!element || !options.notch) return
    // React listens passively, which would let the page scroll under the knob.
    function wheel(e:WheelEvent) {
      if (e.ctrlKey) return
      e.preventDefault()
      if (latest.current.value!==sent.current) adopt()
      move(notches(e)*latest.current.notch!,e.shiftKey)
    }
    element.addEventListener('wheel',wheel,{passive:false})
    return ()=>element.removeEventListener('wheel',wheel)
  },[ref,options.notch])
  const release = (e:PointerEvent<HTMLElement>)=>{if (last.current?.pointer===e.pointerId) last.current = undefined}
  return {
    onPointerDown(e:PointerEvent<HTMLElement>) {
      if (e.button || last.current) return
      e.currentTarget.setPointerCapture(e.pointerId)
      last.current = {x:e.clientX,y:e.clientY,pointer:e.pointerId}
      adopt()
    },
    onPointerMove(e:PointerEvent<HTMLElement>) {
      if (last.current?.pointer!==e.pointerId) return
      const {x,y} = last.current
      last.current = {x:e.clientX,y:e.clientY,pointer:e.pointerId}
      move(latest.current.travel(e.clientX-x,e.clientY-y),e.shiftKey)
    },
    onPointerUp:release,onPointerCancel:release,onLostPointerCapture:release
  }
}
