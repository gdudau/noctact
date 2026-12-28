import {useState} from 'react'
import type {Track} from '../sources/local'
import type {Playlist} from '../sources/desktop'
import { tr } from '../language/translate.mjs'

export function storeNote(storage:Storage,key:string,value:string) {
  if (value) storage.setItem(key,value)
  else storage.removeItem(key)
}

export function Note({target,title}:{target:string,title:string}) {
  const key = 'deckforge.notes.v1.'+target
  const [text,set] = useState(()=>{
    try {return localStorage.getItem(key)??''} catch {return null}
  })
  const [failed,warn] = useState(false)
  if (text===null) return <p role="alert">{tr('Stocarea locală nu este disponibilă.')}</p>
  function edit(value:string) {
    set(value)
    try {
      storeNote(localStorage,key,value)
      warn(false)
    } catch {warn(true)}
  }
  return <div className="note">
    <strong title={title}>{title}</strong>
    <textarea aria-label={title} placeholder={tr('Adaugă o notă…')} rows={3}
      value={text} onChange={e=>edit(e.target.value)}/>
    {failed?<small role="alert">{tr('Nesalvată. Copiază textul înainte de a schimba selecția.')}</small>:
      <small>{text?tr('Salvată local'):tr('Salvare automată pe acest dispozitiv')}</small>}
  </div>
}

export function Notes({track,playlist}:{track?:Track,playlist?:Playlist}) {
  const id = track?.noteKey??'track:'+track?.id
  return <>
    {track && <Note key={id} target={id} title={tr('Piesă · {name}',{name:track.name})}/>}
    {playlist && <Note key={'playlist:'+playlist.id} target={'playlist:'+playlist.id}
      title={tr('Playlist · {name}',{name:playlist.name})}/>}
    {!track && !playlist && <p>{tr('Selectează o piesă sau un playlist.')}</p>}
  </>
}
