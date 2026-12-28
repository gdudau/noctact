import { markers } from './markers.mjs'
import type { Track } from './local'

export type Erased = {track:Track,slot:number,time:number}
const most = 20

// Cues of a connection last until the application closes. The others are saved with the library.
export function saveCue(track:Track,slot:number,time:number|null) {
  if (track.url && !track.source) window.deckforge?.cue(track.id,slot,time)
    .catch(()=>window.dispatchEvent(new Event('cue-error')))
}

export function createErased(put:(item:Erased)=>void) {
  let items:Erased[] = []
  const listeners = new Set<()=>void>()
  function set(next:Erased[]) {
    items = next
    listeners.forEach(run=>run())
  }
  return {
    last:()=>items.at(-1),
    add:(item:Erased)=>set([...items,item].slice(-most)),
    // A new cue in the same place is worth more than the old one.
    forget(id:string,slot:number) {
      const next = items.filter(item=>item.track.id!==id || item.slot!==slot)
      if (next.length<items.length) set(next)
    },
    undo() {
      const item = items.at(-1)
      if (!item) return false
      set(items.slice(0,-1))
      put(item)
      return true
    },
    subscribe(run:()=>void) {
      listeners.add(run)
      return ()=>{listeners.delete(run)}
    }
  }
}
export const erased = createErased(({track,slot,time})=>{
  markers.edit(track.id,slot,time,false)
  saveCue(track,slot,time)
})
