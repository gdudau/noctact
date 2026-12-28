import { useEffect, useRef } from 'react'

const step = 40
const rest = 2000
const idle = 1000

// A text that does not fit moves slowly to its end and back. Under the pointer it stops, and the wheel moves it.
export function Ticker({text,strong}:{text:string,strong?:boolean}) {
  const box = useRef<HTMLDivElement>(null)
  const held = useRef(false)
  useEffect(()=>{
    const element = box.current!
    element.scrollLeft = 0
    const calm = matchMedia('(prefers-reduced-motion:reduce)')
    let side = 1
    let timer = setTimeout(move,rest)
    function move() {
      const room = element.scrollWidth-element.clientWidth
      const still = room<=1 || held.current || calm.matches
      let wait = still ? idle : step
      if (!still) {
        element.scrollLeft += side
        const at = element.scrollLeft
        if (side>0 ? at>=room-1 : at<=0) {
          side = -side
          wait = rest
        }
      }
      timer = setTimeout(move,wait)
    }
    return ()=>clearTimeout(timer)
  },[text])
  const Line = strong ? 'strong' : 'small'
  return <div className="ticker" ref={box} title={text}
    onPointerEnter={()=>{held.current = true}} onPointerLeave={()=>{held.current = false}}
    onWheel={e=>{e.currentTarget.scrollLeft += e.deltaX||e.deltaY}}><Line>{text}</Line></div>
}
