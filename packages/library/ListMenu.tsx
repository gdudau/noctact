import { useState, type MouseEvent } from 'react'
import { Copy, FileInput, FileOutput, Import, ListFilter, ListPlus, Pencil, Share, Trash2, WandSparkles } from 'lucide-react'
import type { Playlist } from '../sources/desktop'
import type { Lists } from '../ui/Playlists'
import type { ListFiles } from '../ui/usePlaylists'
import { onDevice } from '../sources/device'
import { tr } from '../language/translate.mjs'
import { day } from '../history/plays'
import type { Track } from '../sources/local'
import { CollectionForm } from './CollectionForm'
import { NameForm, ProgramStep } from './MenuSteps'
import { Popup, type Place } from './Popup'
import type { Lineup } from './useLineup'

type Step = 'menu'|'create'|'rename'|'delete'|'freeze'|'rekordbox'|'import'
export type Opening = {at:Place,list?:Playlist,step?:Step}

// Next to a button. From the right mouse button, at the pointer.
export const below = (e:MouseEvent<HTMLElement>):Place=>e.currentTarget.getBoundingClientRect()
export function pointed(e:MouseEvent<HTMLElement>,open:(at:Place)=>void) {
  e.preventDefault()
  const {clientX:x,clientY:y} = e
  // The Menu key has no position. A pressed button closes any menu when it is released, so the menu waits for it.
  if (!(e.nativeEvent.buttons&2)) return open(x||y ? {left:x,right:x+210,top:y,bottom:y} : below(e))
  window.addEventListener('pointerup',()=>setTimeout(()=>open({left:x,right:x+210,top:y,bottom:y})),{once:true})
}

export function ListMenu({at,list,step:first='menu',change,files,select,active,lineup,compose,close,lists,tracks}:Opening & Lists & {
  tracks:Track[],
  files:ListFiles,select:(id:number)=>void,active:number,lineup:Lineup,compose:(list?:Playlist)=>void,close:()=>void
}) {
  const [step,go] = useState<Step>(first)
  // The files of other programs are exchanged on a computer.
  const exchange = !onDevice()
  const apply = async(hide:()=>void,action:Parameters<Lists['change']>[0])=>{
    if (await change(action)) hide()
  }
  return <Popup {...{at,step,close}} label={list ? tr('Acțiuni pentru {label}',{label:list.name}) : tr('Playlisturi')}>{hide=>{
    const smart = <button role="menuitem" onClick={()=>{hide();compose()}}>
      <ListFilter size={14}/><span>{tr('Playlist inteligent nou…')}</span></button>
    if (step==='create') return <><NameForm cancel={hide} save={async name=>{
      await apply(hide,{action:'create',name})
    }}/><hr/>{smart}</>
    if (step==='freeze') return <NameForm start={(list!.name+' · '+day(Date.now())).slice(0,80)} cancel={()=>go('menu')}
      save={name=>apply(hide,{action:'create',name,tracks:list!.tracks,guests:list!.guests})}/>
    if (step==='rename') return <NameForm start={list!.name} cancel={()=>go('menu')} save={name=>apply(hide,{action:'rename',id:list!.id,name})}/>
    if (step==='import') return <ProgramStep choose={program=>{
      hide()
      void files.adopt(program)
    }} cancel={()=>go('menu')}/>
    if (step==='rekordbox') return <CollectionForm {...{list,tracks}} cancel={()=>go('menu')} save={move=>{
      hide()
      void files.hand({...move,all:!list,lists:(list ? [list] : lists).map(({name,tracks})=>({name,tracks}))})
    }}/>
    if (step==='delete') return <>
      <p><b>{tr('Ștergi playlistul „{name}”?',{name:list!.name})}</b>{tr('Piesele rămân în bibliotecă și pe disc.')}</p>
      <div><button onClick={()=>go('menu')}>{tr('Renunță')}</button>
        <button className="danger" onClick={()=>{
          if (active===list!.id) select(0)
          void apply(hide,{action:'delete',id:list!.id})
        }}>{tr('Șterge')}</button></div>
    </>
    return <>
      {list && <>
        <small>{list.name}</small>
        <button role="menuitem" disabled={!list.tracks.length} title={tr('Pune piesele primele în Sidelist și pornește AutoMix')}
          onClick={()=>{hide();void lineup(list,true)}}><WandSparkles size={14}/><span>{tr('Redă cu AutoMix')}</span></button>
        <button role="menuitem" disabled={!list.tracks.length} onClick={()=>{hide();void lineup(list,false)}}>
          <ListPlus size={14}/><span>{tr('Adaugă în Sidelist')}</span></button>
        <hr/>
        {list.rules && <>
          <button role="menuitem" onClick={()=>{hide();compose(list)}}><ListFilter size={14}/><span>{tr('Editează regulile…')}</span></button>
          <button role="menuitem" disabled={!list.tracks.length} title={tr('Piesele de acum, într-un playlist care nu se mai schimbă singur')}
            onClick={()=>go('freeze')}><Copy size={14}/><span>{tr('Salvează ca playlist obișnuit…')}</span></button></>}
        <button role="menuitem" onClick={()=>go('rename')}><Pencil size={14}/><span>{tr('Redenumește…')}</span></button>
        {!list.rules && <button role="menuitem" disabled={!list.tracks.length} onClick={()=>{hide();void files.save(list.id)}}>
          <FileOutput size={14}/><span>{tr('Exportă ca M3U…')}</span></button>}
        {exchange && <button role="menuitem" disabled={!list.tracks.length} onClick={()=>go('rekordbox')}>
          <Share size={14}/><span>{tr('Exportă pentru Rekordbox…')}</span></button>}
        <button role="menuitem" onClick={()=>go('delete')}><Trash2 size={14}/><span>{tr('Șterge playlistul…')}</span></button>
        <hr/>
      </>}
      <button role="menuitem" onClick={async()=>{
        hide()
        const id = await files.load()
        if (id) select(id)
      }}><FileInput size={14}/><span>{tr('Importă un playlist M3U…')}</span></button>
      {exchange && <button role="menuitem" onClick={()=>go('import')}><Import size={14}/><span>{tr('Importă din alt program…')}</span></button>}
      {exchange && !list && <button role="menuitem" disabled={!tracks.length} onClick={()=>go('rekordbox')}>
          <Share size={14}/><span>{tr('Exportă pentru Rekordbox…')}</span></button>}
      {smart}
    </>
  }}</Popup>
}
