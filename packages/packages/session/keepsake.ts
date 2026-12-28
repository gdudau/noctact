import { storage as keyboard } from '../keyboard/storage.ts'
import { storage as options } from '../ui/options.ts'
import { storage as samplers } from '../samplers/clips.ts'
import { storage as midi } from '../midi/service.ts'
import { storage as lights } from '../midi/lights.ts'

type Kept = Record<string,string>
type Store = Pick<Storage,'length'|'key'|'getItem'|'setItem'>
const single = new Set([keyboard,options,samplers,midi,lights])
const watched = (key:string)=>single.has(key) || key.startsWith('deckforge.notes.v1.')

export function collect(store:Store):Kept {
  const result:Kept = {}
  for (let i=0;i<store.length;i++) {
    const key = store.key(i)!
    if (watched(key)) result[key] = store.getItem(key)!
  }
  return result
}
// Null means that the page has forgotten the value.
export function changes(before:Kept,now:Kept) {
  const result:Record<string,string|null> = {}
  for (const key of Object.keys(before)) if (!(key in now)) result[key] = null
  for (const [key,value] of Object.entries(now)) if (before[key]!==value) result[key] = value
  return result
}
// What the page still has is newer than the copy, so only missing values return.
export function refill(store:Store,kept:Kept) {
  let count = 0
  for (const [key,value] of Object.entries(kept)) {
    if (!watched(key) || store.getItem(key)!==null) continue
    store.setItem(key,value)
    count++
  }
  return count
}

const interval = 10000
// Runs before the first render. Options and profiles are read very early, so after a return the page starts again.
export async function keepSafe() {
  const desktop = window.deckforge
  if (!desktop) return
  try {
    let sent = await desktop.kept()
    if (refill(localStorage,sent)) {
      location.reload()
      return new Promise<void>(()=>{})
    }
    function send() {
      const now = collect(localStorage)
      const patch = changes(sent,now)
      if (!Object.keys(patch).length) return
      const old = sent
      sent = now
      desktop!.keep(patch).catch(()=>{sent = old})
    }
    send()
    setInterval(send,interval)
    window.addEventListener('pagehide',send)
  } catch { /* Without storage there is nothing to keep. */ }
}
