import { useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'
import './menu.css'

export type Place = {left:number,right:number,top:number,bottom:number}

// A menu or a short question next to a button or the pointer. The browser closes it on Escape or a click outside.
export function Popup({at,step,label,close,children}:{
  at:Place,step:string,label:string,close:()=>void,children:(hide:()=>void)=>ReactNode
}) {
  const menu = useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    const element = menu.current!
    if (!element.matches(':popover-open')) element.showPopover()
    const height = element.offsetHeight
    const below = at.bottom+4
    element.style.top = Math.max(8,Math.min(innerHeight-height-8,below+height<innerHeight-8 ? below : at.top-height-4))+'px'
    element.style.left = Math.max(8,Math.min(innerWidth-element.offsetWidth-8,at.right-element.offsetWidth))+'px'
    element.querySelector<HTMLElement>('input,select,button:not(:disabled)')?.focus()
  },[step])
  function key(e:KeyboardEvent) {
    const side = {ArrowDown:1,ArrowUp:-1}[e.key]
    if (!side || e.target instanceof HTMLSelectElement) return
    // Without this the arrows would also move the selection in the list.
    e.preventDefault()
    e.stopPropagation()
    const items = [...menu.current!.querySelectorAll<HTMLElement>('button:not(:disabled)')]
    items[(items.indexOf(document.activeElement as HTMLElement)+side+items.length)%items.length]?.focus()
  }
  return <div className="rowMenu" popover="auto" ref={menu} role={step==='menu'?'menu':'dialog'} aria-label={label}
    onKeyDown={key} onToggle={e=>{if (e.newState==='closed') close()}}>
    {children(()=>menu.current?.hidePopover())}
  </div>
}
