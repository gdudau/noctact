import { createContext, useContext, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { onCommand } from '../midi/bus'
import { command, initial, type Profiles, type Layout } from './layout'
import { readProfiles, storage } from './storage'

export const Keymap = createContext(initial)

export function useProfiles() {
  const [profiles,set] = useState<Profiles>(()=>{
    try {return readProfiles(key=>localStorage.getItem(key))}
    catch {return {}}
  })
  function save(id:number,layout?:Layout) {
    const next = {...profiles}
    if (layout) next[id]=layout
    else delete next[id]
    localStorage.setItem(storage,JSON.stringify(next))
    set(next)
  }
  return {profiles,save}
}

// The command behind a key, unless the key belongs to a text field or to a dialog.
export function pressed(layout:Layout,e:KeyboardEvent) {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return
  if (document.querySelector('dialog[open]')) return
  const action = command(layout,e.code)
  if (e.target instanceof HTMLElement && (e.target.isContentEditable ||
    e.target.matches('input:not([type=range]),textarea,select') ||
    (e.code.startsWith('Arrow') && e.target.matches('input[type=range]') &&
      !(action?.startsWith('M') && e.target.closest('.cross'))))) return
  return action
}

export function useKeys(side:string,run:(action:string,shift:boolean)=>boolean) {
  const layout = useContext(Keymap)
  useEffect(()=>{
    function key(e:KeyboardEvent) {
      const action = pressed(layout,e)
      if (!action || action[0]!==side || (e.shiftKey && !action.slice(1).startsWith('pad'))) return
      if (e.repeat && !['Mleft','Mright','Lprev','Lnext'].includes(action)) {
        e.preventDefault()
        return
      }
      if (run(action.slice(1),e.shiftKey)) e.preventDefault()
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  },[layout,side,run])
  // Each command must see the state left by the previous one, even when several arrive together.
  useEffect(()=>onCommand(side,action=>flushSync(()=>{run(action,false)})),[side,run])
  return layout
}
