import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useKeys } from '../keyboard/useKeys'
import { shortcut } from '../keyboard/layout'
import type { Track } from '../sources/local'
import { absence } from '../library/absence'
import { askCheck } from './useUpkeep'
import { refusals } from './refusals'
import { tr } from '../language/translate.mjs'

export function assignSelection(side:number,track:Track|undefined,
  blocked:(index:number)=>boolean,load:(index:number,t:Track)=>void) {
  if (!track) return tr('Selectează o piesă din bibliotecă.')
  if (track.away) return absence(track)
  if (track.missing) return tr('Fișierul nu mai este la locul lui. Alege „Localizează fișierul” din meniul piesei.')
  if (blocked(side)) {
    const refusal = tr('Deck {side} redă o piesă. Pune pauză înainte de încărcare.',{side:'AB'[side]})
    refusals.tell(side,refusal)
    return refusal
  }
  load(side,track)
  return ''
}

export function useSelection(visible:Track[],more:(n:number)=>void,limit:number,
  load:(index:number,t:Track)=>void,blocked:(index:number)=>boolean) {
  const [id,pick] = useState('')
  const [notice,notify] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const index = id ? visible.findIndex(t=>t.id===id) : -1
  const autoScroll = useRef(false)
  function select(next:string) {
    notify('')
    pick(next)
  }
  useEffect(()=>{
    if (!notice) return
    const timer = setTimeout(()=>notify(''),6000)
    return ()=>clearTimeout(timer)
  },[notice])
  useLayoutEffect(()=>{
    if (!autoScroll.current) return
    autoScroll.current = false
    listRef.current?.querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest'})
  },[id,limit])
  function place(side:number,track?:Track) {
    // The drive may be back. Then the next attempt works.
    if (track?.missing) askCheck()
    notify(assignSelection(side,track,blocked,load))
  }
  function assign(side:number,action:string) {
    if (action!=='load') return false
    place(side,visible[index])
    return true
  }
  useKeys('A',action=>assign(0,action))
  useKeys('B',action=>assign(1,action))
  const layout = useKeys('L',action=>{
    if (!visible.length) return false
    const next = index<0 ? 0 : Math.max(0,Math.min(visible.length-1,index+(action==='next'?1:-1)))
    if (next>=limit) more(next+100)
    autoScroll.current = true
    select(visible[next].id)
    return true
  })
  const hint = ['A','B'].map(side=>[shortcut(layout,side+'load'),side].filter(Boolean).join(' → ')).join('    ')
  return {listRef,select,id,notice,hint,place}
}
