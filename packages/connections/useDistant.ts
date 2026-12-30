import { useEffect, useMemo, useState } from 'react'
import { fits } from '../audio/harmony.mjs'
import type { Guest, Playlist, Survey } from '../sources/desktop'
import { catalogue } from '../library/useShown'
import { tr } from '../language/translate.mjs'
import type { Choices } from '../ui/useKeyChoice'

type Known = {scope:string,rows:ReadonlyMap<string,Guest>,progress?:Omit<Survey,'rows'>}
const nothing:Known = {scope:'',rows:new Map()}

// What is known about the tracks of the account on screen, including those that the list has not loaded.
// It is read again when moment changes, because the decks also learn.
export function useDistant(scope='',moment?:unknown) {
  const [kept,set] = useState(nothing)
  useEffect(()=>{
    if (!scope) return
    let live = true
    const merge = (items:Guest[],progress?:Known['progress'])=>set(old=>{
      const same = old.scope===scope ? old : {...nothing,scope}
      return {scope,progress:progress??same.progress,
        rows:items.length ? new Map([...same.rows,...items.map(item=>[item.key,item] as const)]) : same.rows}
    })
    const leave = window.deckforge?.onSurvey?.(({rows,...progress})=>{if (progress.scope===scope) merge(rows,progress)})
    void window.deckforge?.distant(scope).then(rows=>{if (live) merge(rows)}).catch(()=>{})
    return ()=>{
      live = false
      leave?.()
    }
  },[scope,moment])
  return kept.scope===scope ? kept : nothing
}
export type Distant = ReturnType<typeof useDistant>

// How much of the server the key filter can search.
export const coverage = ({rows,progress}:Distant,total:number)=>
  tr('Potriviri din {known} piese analizate. Pe server sunt {total}.',{known:rows.size,total:progress?.total||total})+
  (progress?.active ? ' '+tr('Analiza continuă în fundal.') : '')

// The tracks of a whole server that mix in key, in the shape of a playlist: their addresses are asked for by key.
export function useFitting({rows}:Distant,match:string|null|undefined,choices:Choices):Playlist|undefined {
  return useMemo(()=>{
    if (!match) return
    const guests = Array.from(rows.values(),row=>({...row,rating:null,tags:null,userKey:row.key in choices ? choices[row.key] : row.userKey}))
      .filter(row=>fits(match,row.userKey??row.musicalKey))
    return {id:catalogue,name:'',tracks:guests.map(({key})=>key),guests}
  },[rows,match,choices])
}
