import { useCallback, useEffect, useRef, type RefObject } from 'react'
import type { Playlist } from '../sources/desktop'
import { restore } from '../sources/desktop'
import type { Track } from '../sources/local'
import { plural, tr } from '../language/translate.mjs'

export type Upkeep = {remove:(tracks:Track[])=>Promise<void>,locate:(track:Track)=>Promise<void>,
  chooseKey:(track:Track,key:string|null)=>Promise<void>,rate:(tracks:Track[],rating:number|null)=>Promise<void>,
  chooseEnergy:(track:Track,energy:number|null)=>Promise<void>}
const pause = 10000

// Asks for a new check of the files, for example after a track fails to load.
export const askCheck = ()=>window.dispatchEvent(new Event('library-check'))

export function useUpkeep(catalog:RefObject<Map<string,Track>>,publish:()=>void,
  setLists:(lists:Playlist[])=>void,{say,warn}:Record<'say'|'warn',(text:string)=>void>) {
  const desktop = window.deckforge
  const last = useRef(0)
  const check = useCallback(async()=>{
    if (!desktop) return
    last.current = Date.now()
    const lost = new Set(await desktop.missing().catch(()=>[]))
    let changed = false
    for (const [id,track] of catalog.current) {
      if (!!track.missing===lost.has(id)) continue
      catalog.current.set(id,{...track,missing:lost.has(id)})
      changed = true
    }
    if (changed) publish()
  },[desktop])
  useEffect(()=>{
    // An external drive may return while the window is in the background.
    const focus = ()=>{if (Date.now()-last.current>pause) void check()}
    window.addEventListener('focus',focus)
    window.addEventListener('library-check',check)
    return ()=>{
      window.removeEventListener('focus',focus)
      window.removeEventListener('library-check',check)
    }
  },[check])
  async function remove(tracks:Track[]) {
    if (!tracks.length) return
    try {
      const ids = tracks.map(track=>track.id)
      if (desktop) setLists(await desktop.remove(ids))
      for (const id of ids) {
        catalog.current.delete(id)
        try {localStorage.removeItem('deckforge.notes.v1.track:'+id)}
        catch { /* Notes are optional. */ }
      }
      publish()
      const done = plural(ids.length,'„{name}” a fost eliminată din bibliotecă.','{count} piese au fost eliminate din bibliotecă.',
        '{count} de piese au fost eliminate din bibliotecă.',{name:tracks[0].name})
      say(tracks.some(track=>!track.missing) ? done+' '+tr('Fișierul audio rămâne pe disc.') : done)
    } catch {warn(tr('Nu am putut elimina din bibliotecă. Încearcă din nou.'))}
  }
  async function locate(track:Track) {
    try {
      const result = await desktop?.locate(track.id)
      if (!result) return
      if (result.error) return warn(result.error==='DUPLICATE' ?
        tr('Fișierul ales există deja în bibliotecă. Elimină una dintre cele două intrări.') :
        tr('Fișierul ales nu poate fi folosit. Alege un fișier audio.'))
      for (const row of result.rows) catalog.current.set(row.id,restore(row))
      publish()
      const others = result.rows.length-1
      const found = tr('Fișierul a fost găsit.')
      say(!others ? found : found+' '+plural(others,'Am regăsit și încă o piesă mutată împreună cu el.',
        'Am regăsit și {count} piese mutate împreună cu el.','Am regăsit și {count} de piese mutate împreună cu el.'))
    } catch {warn(tr('Nu am putut schimba locația fișierului.'))}
  }
  return {check,remove,locate}
}
