import { useEffect } from 'react'

// A slider moved with the mouse gives focus back, so arrows return to their mapped commands.
// Focus reached with Tab is kept for keyboard adjustments.
export function releaseSlider(active:Element|null) {
  if (active instanceof HTMLElement && active.matches('input[type=range]')) active.blur()
}

// A button pressed with the mouse gives focus back too. Otherwise Space or Enter would press it again.
// Clicks made from the keyboard have no count. Menus and dialogs keep their own order.
export function releaseButton({target,detail}:Pick<MouseEvent,'target'|'detail'>,active:Element|null) {
  if (!detail || !(target instanceof HTMLElement)) return
  const button = target.closest<HTMLElement>('button')
  if (button && button===active && !button.closest('dialog,[popover]')) button.blur()
}

export function usePointerFocus() {
  useEffect(()=>{
    const release = ()=>releaseSlider(document.activeElement)
    const press = (e:MouseEvent)=>releaseButton(e,document.activeElement)
    const events = ['pointerup','pointercancel']
    events.forEach(name=>window.addEventListener(name,release))
    window.addEventListener('click',press)
    // A list chosen with the mouse would keep the focus, and the next letter would change it again.
    let mouse = false
    const point = ()=>{mouse = true}
    const type = ()=>{mouse = false}
    const choose = ({target}:Event)=>{
      if (mouse && target instanceof HTMLSelectElement && !target.closest('dialog')) target.blur()
    }
    window.addEventListener('pointerdown',point,true)
    window.addEventListener('keydown',type,true)
    window.addEventListener('change',choose)
    return ()=>{
      events.forEach(name=>window.removeEventListener(name,release))
      window.removeEventListener('click',press)
      window.removeEventListener('pointerdown',point,true)
      window.removeEventListener('keydown',type,true)
      window.removeEventListener('change',choose)
    }
  },[])
}
