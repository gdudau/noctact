import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { css, fit, least, most, press, usual } from './split'
import { tr } from '../language/translate.mjs'
import './splitter.css'

type Props = {value:number|null,change:(value:number|null)=>void}

// Shares the height between the console and the list.
export function Splitter({value,change}:Props) {
  const drag = useRef<{y:number,from:number,to:number}>(undefined)
  const current = fit(value??usual(innerHeight),innerHeight)
  function move(e:PointerEvent<HTMLElement>) {
    const state = drag.current
    if (!state) return
    state.to = fit(state.from+e.clientY-state.y,innerHeight)
    // The style is written directly, so the decks are not rendered for every pixel.
    e.currentTarget.closest('main')?.style.setProperty('--unit',css(state.to))
  }
  function end(e:PointerEvent<HTMLElement>) {
    const state = drag.current
    drag.current = undefined
    if (!state) return
    if (state.to!==state.from) change(state.to)
    else if (value===null) e.currentTarget.closest('main')?.style.removeProperty('--unit')
  }
  function key(e:KeyboardEvent) {
    if (e.ctrlKey || e.altKey || e.metaKey) return
    const next = press(e.key,current,innerHeight)
    if (next===undefined) return
    e.preventDefault()
    change(next)
  }
  return <div className="splitter" role="separator" aria-orientation="horizontal" tabIndex={0}
    aria-label={tr('Înălțimea consolei')} aria-valuenow={current} aria-valuemin={least} aria-valuemax={most(innerHeight)}
    title={tr('Trage pentru a împărți spațiul între platane și listă. Dublu clic revine la automat.')}
    onKeyDown={key} onDoubleClick={()=>change(null)}
    onPointerDown={e=>{
      if (e.button || !e.isPrimary) return
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current = {y:e.clientY,from:current,to:current}
    }}
    onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}/>
}
