import { useMemo, useState } from 'react'
import type { Playlist } from '../sources/desktop'
import type { Track } from '../sources/local'
import { tr } from '../language/translate.mjs'
import { root, whole } from './moved.mjs'

const storage = 'deckforge.rekordbox.v1'
export type Move = {from:string,to:string}
function saved() {
  try {return localStorage.getItem(storage)??''}
  catch {return ''}
}

// Rekordbox usually runs on another computer, where the same files have another path.
export function CollectionForm({list,tracks,save,cancel}:{list?:Playlist,tracks:Track[],save:(move:Move)=>void,cancel:()=>void}) {
  const here = useMemo(()=>{
    const ids = list && new Set(list.tracks)
    return root(tracks.filter(track=>!ids || ids.has(track.id)).map(track=>track.folder))
  },[list,tracks])
  const [from,setFrom] = useState(here)
  const [to,setTo] = useState(saved)
  const right = !to.trim() || whole(to) && whole(from)
  return <form className="collectionForm" onSubmit={e=>{
    e.preventDefault()
    try {localStorage.setItem(storage,to.trim())} catch { /* It is asked again next time. */ }
    save({from,to})
  }}>
    <p><b>{list ? tr('Exportă „{name}” pentru Rekordbox',{name:list.name}) : tr('Exportă toată biblioteca pentru Rekordbox')}</b></p>
    <label>{tr('Muzica pe acest calculator')}<input value={from} spellCheck={false} onChange={e=>setFrom(e.target.value)}/></label>
    <label>{tr('Aceeași muzică pe calculatorul cu Rekordbox')}<input value={to} spellCheck={false} placeholder="D:\Music"
      onChange={e=>setTo(e.target.value)}/></label>
    <small>{right ? tr('Lasă al doilea câmp gol dacă Rekordbox citește fișierele din același loc.') :
      tr('Scrie calea completă, de exemplu D:\\Music sau /Users/nume/Music.')}</small>
    <div><button type="button" onClick={cancel}>{tr('Renunță')}</button>
      <button type="submit" disabled={!right}>{tr('Alege fișierul…')}</button></div>
  </form>
}
