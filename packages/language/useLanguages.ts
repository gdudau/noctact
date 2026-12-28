import { useEffect } from 'react'
import { initial, known, publish } from './dictionaries.mjs'

const longest = 3000

async function load() {
  const list = await window.deckforge?.languages()
  if (list) publish(list)
  return !!list
}
// The saved language may come from a pack, so the first render waits for it, but not for long.
export const prepare = ()=>Promise.race([load(),new Promise(done=>setTimeout(done,longest))]).catch(()=>{})

// Follows the packs that are installed or removed while the application is open.
export function useLanguages(language:string,change:(language:string)=>void) {
  useEffect(()=>window.deckforge?.onLanguages(()=>{
    void load().then(ready=>{if (ready) change(known(language) ? language : initial)}).catch(()=>{})
  }),[language,change])
}
