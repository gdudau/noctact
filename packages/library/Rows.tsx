import { useEffect, useLayoutEffect, useState, type ReactNode, type RefObject } from 'react'
import type { Track } from '../sources/local'
import { dragged } from './dragged'
import { drawn, rowHeight } from './rows'

// Draws only the rows near the screen, so a library with thousands of tracks scrolls like a short one.
export function Rows({list,tracks,draw,near}:{
  list:RefObject<HTMLDivElement|null>,tracks:Track[],draw:(track:Track,index:number)=>ReactNode,near?:()=>void
}) {
  const [view,set] = useState({from:0,to:40,row:32})
  function measure() {
    const element = list.current
    if (!element?.clientHeight) return
    const row = rowHeight(element)
    const next = drawn(element.scrollTop,element.clientHeight,row,tracks.length)
    set(old=>{
      // The row that is dragged must stay in the page, otherwise the browser ends the gesture without a word.
      if (dragged.peek().length) {
        next.from = Math.min(next.from,old.from)
        next.to = Math.min(tracks.length,Math.max(next.to,old.to))
      }
      return old.from===next.from && old.to===next.to && old.row===row ? old : {...next,row}
    })
  }
  // Another list, a compact row or a wider panel may change the measure.
  useLayoutEffect(measure)
  useEffect(()=>{
    const element = list.current!
    const watch = new ResizeObserver(measure)
    watch.observe(element)
    element.addEventListener('scroll',measure,{passive:true})
    return ()=>{
      watch.disconnect()
      element.removeEventListener('scroll',measure)
    }
  },[tracks.length])
  const from = Math.min(view.from,tracks.length), to = Math.min(view.to,tracks.length)
  useEffect(()=>{if (to>=tracks.length-20) near?.()})
  return <>
    {from>0 && <div role="presentation" style={{height:from*view.row}}/>}
    {tracks.slice(from,to).map((track,i)=>draw(track,from+i))}
    {to<tracks.length && <div role="presentation" style={{height:(tracks.length-to)*view.row}}/>}
  </>
}
