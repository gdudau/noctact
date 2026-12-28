import { useEffect, useState, useSyncExternalStore } from 'react'
import { X } from 'lucide-react'
import { erased, type Erased } from '../sources/erased'
import { tr } from '../language/translate.mjs'

const shown = 10000

// A cue erased by mistake returns from here or with Ctrl+Z, which also works after the message has gone.
export function UndoCue() {
  const last = useSyncExternalStore(erased.subscribe,erased.last)
  const [item,show] = useState<Erased>()
  useEffect(()=>{
    show(last)
    const timer = setTimeout(()=>show(undefined),shown)
    return ()=>clearTimeout(timer)
  },[last])
  useEffect(()=>{
    function key(e:KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase()!=='z' || e.repeat) return
      if (document.querySelector('dialog[open]')) return
      if (e.target instanceof HTMLElement && e.target.matches('input:not([type=range]),textarea,select,[contenteditable]')) return
      if (erased.undo()) e.preventDefault()
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  },[])
  if (!item) return null
  return <div className="undoCue" role="status">
    <span>{tr('Hot Cue {number} șters din „{name}”.',{number:item.slot+1,name:item.track.name})}</span>
    <button title="Ctrl+Z" onClick={()=>erased.undo()}>{tr('Anulează ștergerea')}</button>
    <button aria-label={tr('Închide mesajul')} onClick={()=>show(undefined)}><X size={13}/></button>
  </div>
}
