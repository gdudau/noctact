import { useRef, useState, type ReactNode } from 'react'
import { Check, Ellipsis, FolderSearch, ListPlus, Music4, Plus, Trash2 } from 'lucide-react'
import type { Track } from '../sources/local'
import type { Lists } from '../ui/Playlists'
import type { Upkeep } from '../ui/useUpkeep'
import { onDevice } from '../sources/device'
import { memberId, members } from './members'
import { TagPicker } from './Labels'
import { Stars } from './Stars'
import { KeyPicker } from './KeyPicker'
import { Popup } from './Popup'
import { NameForm, Removal } from './MenuSteps'
import { plural, tr } from '../language/translate.mjs'

type Props = Lists & {tracks:Track[],upkeep:Upkeep,loaded:boolean}
type Step = 'menu'|'name'|'key'|'remove'

function Items({tracks,lists,change,upkeep,loaded,anchor,close}:Props & {anchor:HTMLElement,close:()=>void}) {
  const [step,go] = useState<Step>('menu')
  const ids = tracks.map(memberId)
  // Only files of the library can be located or removed from it.
  const local = !tracks.some(track=>track.source)
  const run = (hide:()=>void,action:()=>unknown)=>()=>{
    hide()
    void action()
  }
  const label = tracks.length===1 ? tracks[0].name : plural(tracks.length,'o piesă','{count} piese','{count} de piese')
  return <Popup {...{step,close}} at={anchor.getBoundingClientRect()} label={tr('Acțiuni pentru {label}',{label})}>{hide=><>
    {step==='remove' && <Removal {...{tracks,lists}} cancel={()=>go('menu')} confirm={run(hide,()=>upkeep.remove(tracks))}/>}
    {step==='name' && <NameForm cancel={()=>go('menu')} save={async name=>{
      if (await change({action:'create',name,...members(tracks)})) hide()
    }}/>}
    {step==='key' && <><small>{tr('Tonalitate')}</small>
      <KeyPicker track={tracks[0]} chooseKey={upkeep.chooseKey} done={hide}/></>}
    {step==='menu' && <>
      <small>{tr('Rating')}</small>
      <Stars {...{tracks}} rate={upkeep.rate} done={hide}/>
      <small>{tr('Etichete')}</small>
      <TagPicker tracks={tracks}/>
      <small>{tr('Adaugă în playlist')}</small>
      {lists.filter(list=>!list.rules).map(list=>{
        const own = new Set(list.tracks)
        const inside = ids.every(id=>own.has(id))
        return <button key={list.id} role="menuitem" disabled={inside}
          onClick={run(hide,()=>change({action:'add',id:list.id,...members(tracks)}))}>
          {inside ? <Check size={14}/> : <ListPlus size={14}/>}<span>{list.name}</span></button>
      })}
      <button role="menuitem" onClick={()=>go('name')}><Plus size={14}/><span>{tr('Playlist nou…')}</span></button>
      <hr/>
      {tracks.length===1 && <button role="menuitem" onClick={()=>go('key')}><Music4 size={14}/><span>{tr('Corectează tonalitatea…')}</span></button>}
      {local && <>
      {tracks.length===1 && tracks[0].missing && !onDevice() && <button role="menuitem" onClick={run(hide,()=>upkeep.locate(tracks[0]))}>
        <FolderSearch size={14}/><span>{tr('Localizează fișierul…')}</span></button>}
      <button role="menuitem" disabled={loaded} title={loaded?tr('O piesă este încărcată pe un deck'):undefined} onClick={()=>go('remove')}>
        <Trash2 size={14}/><span>{tr('Elimină din bibliotecă…')}</span></button></>}
    </>}
  </>}</Popup>
}

// A native select changed its value when a letter was typed while it had focus. This opens and closes explicitly.
export function RowMenu({children,tab,...props}:Props & {children?:ReactNode,tab?:number}) {
  const button = useRef<HTMLButtonElement>(null)
  const [open,set] = useState(false)
  const title = props.tracks[0].source ? tr('Rating, etichete, playlist și tonalitate') : tr('Rating, etichete, playlist, tonalitate, localizare și eliminare')
  return <>
    <button ref={button} tabIndex={tab} className={children?'':'more'} title={children?undefined:title} aria-haspopup="menu" aria-expanded={open}
      aria-label={children?undefined:tr('Acțiuni pentru {name}',{name:props.tracks[0].name})} onClick={()=>set(true)}>{children??<Ellipsis size={15}/>}</button>
    {open && <Items {...props} anchor={button.current!} close={()=>set(false)}/>}
  </>
}
