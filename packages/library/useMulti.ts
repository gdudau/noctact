import { useState, type KeyboardEvent } from 'react'
import type { Track } from '../sources/local'
import { span } from './collection'

export type Press = {shiftKey:boolean,ctrlKey:boolean,metaKey:boolean}
const none = {anchor:'',from:'',ids:new Set<string>()}

// Several rows around the current one. Any other change of the current row ends the group.
export function useMulti(visible:Track[],id:string,select:(id:string)=>void) {
  const [group,set] = useState(none)
  const active = !!id && group.anchor===id && group.ids.size>1
  const many = active ? visible.filter(track=>group.ids.has(track.id)) : []
  function mark(anchor:string,from:string,ids:Set<string>) {
    select(anchor)
    set({anchor,from,ids})
  }
  function extend(to:string) {
    const from = active ? group.from : id||to
    mark(to,from,new Set(span(visible,from,to)))
  }
  function pick(next:string,press?:Press) {
    if (press?.shiftKey) return extend(next)
    if (!press?.ctrlKey && !press?.metaKey) return select(next)
    const ids = new Set(active ? group.ids : id ? [id] : [])
    if (!ids.delete(next)) ids.add(next)
    const anchor = ids.has(next) ? next : [...ids].at(-1)??''
    mark(anchor,anchor,ids)
  }
  function key(e:KeyboardEvent) {
    if (e.altKey) return
    const control = e.ctrlKey || e.metaKey
    if (control && !e.shiftKey && e.code==='KeyA' && visible.length) {
      const anchor = id||visible[0].id
      mark(anchor,anchor,new Set(visible.map(track=>track.id)))
    } else if (e.key==='Escape' && active) set(none)
    else if (e.shiftKey && !control && (e.key==='ArrowUp' || e.key==='ArrowDown')) {
      const at = visible.findIndex(track=>track.id===id)
      const next = visible[at+(e.key==='ArrowUp'?-1:1)]
      if (next) extend(next.id)
    } else return
    e.preventDefault()
  }
  const ids = active ? group.ids : none.ids
  return {many,ids,pick,key,clear:()=>set(none)}
}
