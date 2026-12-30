import { useEffect } from 'react'

type Spot = Pick<PointerEvent,'clientX'|'clientY'>
export const within = ({clientX:x,clientY:y}:Spot,{left,right,top,bottom}:Pick<DOMRect,'left'|'right'|'top'|'bottom'>)=>
  x>=left && x<=right && y>=top && y<=bottom

// The browser sends a click only for the first finger. With one hand on a fader or on the platter,
// the buttons pressed by the other hand would do nothing, so their click is made here.
export function useSecondFinger() {
  useEffect(()=>{
    const down = new Map<number,HTMLButtonElement>()
    let made:{button:HTMLButtonElement,time:number}|undefined
    function press(e:PointerEvent) {
      if (e.pointerType!=='touch' || e.isPrimary || !(e.target instanceof Element)) return
      const button = e.target.closest('button')
      if (button) down.set(e.pointerId,button)
    }
    function lift(e:PointerEvent) {
      const button = down.get(e.pointerId)
      down.delete(e.pointerId)
      if (!button?.isConnected || button.disabled || !within(e,button.getBoundingClientRect())) return
      made = {button,time:e.timeStamp}
      button.click()
    }
    const forget = (e:PointerEvent)=>{down.delete(e.pointerId)}
    // A browser that does send its own click must not press the button twice.
    function once(e:MouseEvent) {
      if (!e.isTrusted || !made || e.timeStamp-made.time>400 || !made.button.contains(e.target as Node)) return
      made = undefined
      e.stopPropagation()
      e.preventDefault()
    }
    window.addEventListener('pointerdown',press,true)
    window.addEventListener('pointerup',lift,true)
    window.addEventListener('pointercancel',forget,true)
    window.addEventListener('click',once,true)
    return ()=>{
      window.removeEventListener('pointerdown',press,true)
      window.removeEventListener('pointerup',lift,true)
      window.removeEventListener('pointercancel',forget,true)
      window.removeEventListener('click',once,true)
    }
  },[])
}
