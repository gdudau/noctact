import type { RefObject } from 'react'
import { tr } from '../language/translate.mjs'
import type { Track } from '../sources/local'

// The energy chosen by the user stays before the estimate. Null returns to the estimate.
export function useEnergy(catalog:RefObject<Map<string,Track>>,publish:()=>void,warn:(text:string)=>void) {
  return async function chooseEnergy({id}:Track,userEnergy:number|null) {
    const item = catalog.current.get(id)
    if (!item) return
    catalog.current.set(id,{...item,userEnergy,energy:userEnergy??item.autoEnergy??null})
    publish()
    await window.deckforge?.energy(id,userEnergy).catch(()=>warn(tr('Nu am putut salva energia în SQLite.')))
  }
}
