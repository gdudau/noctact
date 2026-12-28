import { useContext, type CSSProperties } from 'react'
import { tr } from '../language/translate.mjs'
import type { Track } from '../sources/local'
import { tagged, tags } from './tags.mjs'
import { tagName, Tags } from './useTags'
import './labels.css'

const ink = (slot:number)=>({'--tag':tags[slot][0]}) as CSSProperties

export function Dots({track}:{track:Track}) {
  const {names} = useContext(Tags)
  const own = tags.flatMap((_,slot)=>tagged(track.tags,slot) ? [slot] : [])
  if (!own.length) return null
  const text = own.map(slot=>tagName(names,slot)).join(', ')
  return <span className="tagDots" role="img" aria-label={tr('Etichete: {names}',{names:text})} title={text}>
    {own.map(slot=><i key={slot} style={ink(slot)}/>)}</span>
}

export function TagPicker({tracks}:{tracks:Track[]}) {
  const {names,tag} = useContext(Tags)
  return <div className="tagPicker" role="group" aria-label={tr('Etichete')}>
    {tags.map((_,slot)=>{
      const name = tagName(names,slot)
      return <button key={slot} style={ink(slot)} aria-pressed={tracks.every(track=>tagged(track.tags,slot))}
        aria-label={name} title={name} onClick={()=>void tag(tracks,slot)}/>
    })}
  </div>
}

export function TagNames() {
  const {names,rename} = useContext(Tags)
  return <details className="tagNames"><summary>{tr('Numele etichetelor')}</summary>
    {tags.map(([,color],slot)=><label key={slot} style={ink(slot)}><i/>
      <input key={names[slot]} defaultValue={names[slot]} maxLength={40} placeholder={tr(color)}
        aria-label={tr('Nume pentru eticheta {color}',{color:tr(color)})} onBlur={e=>void rename(slot,e.target.value)}
        onKeyDown={e=>{if (e.key==='Enter') e.currentTarget.blur()}}/></label>)}
  </details>
}
