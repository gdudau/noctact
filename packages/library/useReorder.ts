import { useEffect, useRef, type DragEvent, type KeyboardEvent } from 'react'
import type { Change, Playlist } from '../sources/desktop'
import type { Track } from '../sources/local'
import { arrange } from './collection'
import { memberId } from './members'
import { dragged } from './dragged'
import { tr } from '../language/translate.mjs'

type Options = {
  list?:Playlist,free:boolean,moving:Track[],
  change:(action:Change)=>unknown,say:(text:string)=>void
}
const mark = 'drop'

// Changes the order of a playlist by dragging rows or with Alt and the arrows.
export function useReorder({list,free,moving,change,say}:Options) {
  const target = useRef<HTMLElement>(undefined)
  const follow = useRef(false)
  useEffect(()=>{
    if (follow.current) document.querySelector('.list [aria-current=true]')?.scrollIntoView({block:'nearest'})
    follow.current = false
  },[list])
  function point(row?:HTMLElement,side='') {
    if (target.current && target.current!==row) delete target.current.dataset[mark]
    target.current = row
    if (row) row.dataset[mark] = side
  }
  function order(ids:string[],place:(tracks:string[],moving:Set<string>)=>string[]) {
    if (!list || !ids.length) return
    if (!free) return say(tr('Pentru reordonare, golește căutarea, oprește filtrul de tonalitate și apasă # ca să revii la ordinea playlistului.'))
    const tracks = place(list.tracks,new Set(ids))
    if (tracks.some((id,i)=>id!==list.tracks[i])) void change({action:'order',id:list.id,tracks})
  }
  const own = ()=>list ? dragged.peek().filter(track=>list.tracks.includes(memberId(track))) : []
  function over(e:DragEvent<HTMLElement>) {
    if (!own().length) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    const rows = e.currentTarget.querySelectorAll<HTMLElement>('.trackRow[data-id]')
    const row = (e.target as Element).closest<HTMLElement>('.trackRow')
    if (!free || !rows.length) return
    if (!row) return point(rows[rows.length-1],'after')
    // Over the headings. Only the first track of the list may receive something above it.
    if (!row.dataset.id) return point(rows[0].ariaRowIndex==='2' ? rows[0] : undefined,'before')
    const {top,height} = row.getBoundingClientRect()
    point(row,e.clientY<top+height/2 ? 'before' : 'after')
  }
  function drop(e:DragEvent<HTMLElement>) {
    const ids = own().map(memberId)
    if (!ids.length) return
    e.preventDefault()
    e.stopPropagation()
    dragged.end()
    const {id,[mark]:side} = target.current?.dataset??{}
    point()
    order(ids,(tracks,set)=>id ? arrange(tracks,set,id,side==='after') : tracks)
  }
  function leave(e:DragEvent<HTMLElement>) {
    if (!e.currentTarget.contains(e.relatedTarget as Node|null)) point()
  }
  function key(e:KeyboardEvent) {
    if (!list || !e.altKey || e.ctrlKey || e.shiftKey || (e.key!=='ArrowUp' && e.key!=='ArrowDown')) return
    e.preventDefault()
    const up = e.key==='ArrowUp'
    follow.current = true
    order(moving.map(memberId),(tracks,set)=>{
      const edge = up ? tracks.findIndex(id=>set.has(id))-1 : tracks.map(id=>set.has(id)).lastIndexOf(true)+1
      return tracks[edge] ? arrange(tracks,set,tracks[edge],!up) : tracks
    })
  }
  return {key,handlers:{onDragOver:over,onDrop:drop,onDragLeave:leave,onDragEnd:()=>point()}}
}
