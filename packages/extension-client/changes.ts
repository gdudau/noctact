import type { EventName, State } from '../extension-sdk'

export type Change = {name:EventName,side?:number}
const same = (a:number|null,b:number|null)=>a===b || a!==null && b!==null && Math.abs(a-b)<.005

// Compares two moments, so short pauses made by scratching or by the player do not become events.
export function changes(before:State|undefined,now:State):Change[] {
  const list:Change[] = []
  now.decks.forEach((deck,side)=>{
    const old = before?.decks[side]
    const loaded = !!deck.track && deck.id!==old?.id
    if (old?.playing && (!deck.playing || loaded || !deck.track)) list.push({name:'deck.pause',side})
    if (loaded) list.push({name:'deck.load',side})
    if (deck.playing && (!old?.playing || loaded)) list.push({name:'deck.play',side})
    if (deck.track && !loaded && old && (!same(deck.bpm,old.bpm) || !same(deck.rate,old.rate)))
      list.push({name:'deck.tempo',side})
  })
  const {crossfader,volumes,master} = now.mixer
  const mixer = before?.mixer
  if (!mixer || crossfader!==mixer.crossfader || master!==mixer.master ||
    volumes.some((value,i)=>value!==mixer.volumes[i])) list.push({name:'mixer.change'})
  return list
}
