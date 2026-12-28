import { useEffect, useRef, type PointerEvent } from 'react'
import { rotationDelta } from '../audio/visual.mjs'
import { turn, type Hand } from '../audio/hand'
import { Mark } from '../brand/Logo'
import { tr } from '../language/translate.mjs'

function angle(e:PointerEvent) {
  const box = e.currentTarget.getBoundingClientRect()
  return Math.atan2(e.clientY-box.top-box.height/2,e.clientX-box.left-box.width/2)
}

export function Platter({hand,media,id,duration,time,playing}:{time:number,playing:boolean,hand:Hand,media:HTMLAudioElement,id:string,duration:number}) {
  const disc = useRef<HTMLDivElement>(null)
  const drag = useRef<{angle:number, pointer:number} | null>(null)
  useEffect(() => {
    const moving = !matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    function rotate() {
      if (disc.current) disc.current.style.transform = 'rotate('+media.currentTime*200+'deg)'
      if (moving && !media.paused) frame = requestAnimationFrame(rotate)
    }
    function sync() {
      cancelAnimationFrame(frame)
      rotate()
    }
    const events = ['playing','pause','seeking','emptied','ended']
    events.forEach(name => media.addEventListener(name,sync))
    sync()
    return () => {
      cancelAnimationFrame(frame)
      events.forEach(name => media.removeEventListener(name,sync))
    }
  },[media])
  function begin(e:PointerEvent) {
    if (!duration || e.button !== 0 || drag.current) return
    if (!hand.begin()) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = {angle:angle(e),pointer:e.pointerId}
  }
  function move(e:PointerEvent) {
    const state = drag.current
    if (!state || e.pointerId !== state.pointer) return
    const next = angle(e)
    hand.move(rotationDelta(state.angle,next)*turn/(2*Math.PI))
    state.angle = next
  }
  function end(e:PointerEvent) {
    if (drag.current?.pointer !== e.pointerId) return
    drag.current = null
    hand.end()
  }
  const progress = duration ? Math.min(1,time/duration) : 0
  return <div className="rim" data-playing={playing} title={tr('Rotește pentru poziționare fină • 1,8 s / tură')}
    onPointerDown={begin} onPointerMove={move} onLostPointerCapture={end}>
    <div className="vinyl" ref={disc}/>
    <svg className="discProgress" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="46" stroke="var(--line)"/>
      <circle cx="50" cy="50" r="46" pathLength="1" stroke="currentColor"
        strokeDasharray={progress+' 1'} transform="rotate(-90 50 50)"/>
    </svg>
    <div className="label">
      {duration ? <><b>{id}</b><small>{Math.floor(progress*100)}%</small></> :
        <><Mark/><small>{tr('DECK {id}',{id})}</small></>}
    </div>
  </div>
}
