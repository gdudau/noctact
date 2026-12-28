import type { Track } from '../sources/local'
import { tr } from '../language/translate.mjs'
import type { Ports } from './ports'

// Keeps the next track ready on the free deck. A track that was already heard is spent.
export function createShelf({side,queue,take,load,say}:Ports) {
  const spent:(Track|undefined)[] = []
  let mine:Track|undefined
  let pending:{index:number,old?:Track}|undefined

  function fresh(index:number) {
    const {track,media} = side(index)
    return track && track!==spent[index] && !track.missing && !media.error ? track : undefined
  }
  function spend(index:number) {spent[index] = side(index).track}
  function fail(index:number) {
    const {track} = side(index)
    if (!track) return
    say(tr('AutoMix a sărit peste „{name}”: piesa nu poate fi redată.',{name:track.name}))
    take(track.id)
    spend(index)
  }
  // Undefined while a track is still on its way, null when there is nothing left to play.
  function next(index:number):Track|undefined|null {
    const {track,media} = side(index)
    if (pending) {
      if (side(pending.index).track===pending.old) return
      mine = side(pending.index).track
      pending = undefined
    }
    if (track && track!==spent[index] && (media.error || track.missing)) {
      fail(index)
      return
    }
    const first = queue().find(item=>!item.missing)
    const ready = fresh(index)
    // A track placed on the deck by hand has priority. Our own follows the order of the list.
    if (ready && (ready!==mine || ready.id===first?.id)) return ready
    if (ready) spend(index)
    if (!first) return null
    pending = {index,old:track}
    load(index,first)
  }
  // At the start, a deck left deep inside a track does not count as prepared.
  function begin() {
    mine = pending = undefined
    for (const index of [0,1]) {
      const {media} = side(index)
      spent[index] = media.currentTime>30 || media.ended ? side(index).track : undefined
    }
  }
  const own = (track:Track)=>track===mine
  return {own,fresh,spend,fail,next,begin}
}
