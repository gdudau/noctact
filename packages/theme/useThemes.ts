import { useEffect, useSyncExternalStore } from 'react'
import { wear } from './current'
import { publish, themes, watch } from './themes.mjs'

const longest = 3000
async function load() {
  const list = await window.deckforge?.themes()
  if (list) publish(list)
}
// The saved theme may come from a pack, so the first render waits for it, but not for long.
export const prepareThemes = ()=>Promise.race([load(),new Promise(done=>setTimeout(done,longest))]).catch(()=>{})

let list = themes()
watch(()=>{list = themes()})
export const useThemeList = ()=>useSyncExternalStore(watch,()=>list,()=>list)

// Follows the choice and the packs that are installed, replaced or removed while the application is open.
export function useThemes(theme:string) {
  const all = useThemeList()
  useEffect(()=>wear(theme),[theme,all])
  useEffect(()=>window.deckforge?.onThemes(()=>void load().catch(()=>{})),[])
}
