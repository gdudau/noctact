import { AudioLines, CloudOff, FileX2, Music2, Minus, Plus } from 'lucide-react'
import type { Track } from '../sources/local'
import type { Lists } from './Playlists'
import type { Upkeep } from './useUpkeep'
import type { Press } from '../library/useMulti'
import { dragged } from '../library/dragged'
import { RowMenu } from '../library/RowMenu'
import { memberId } from '../library/members'
import { absence } from '../library/absence'
import { keyTitle } from '../library/keys'
import { RateCell } from '../library/Stars'
import { Dots } from '../library/Labels'
import { Mark } from '../history/Mark'
import { tr } from '../language/translate.mjs'

export const rowId = (id:string)=>'row-'+id

export function TrackRow({upkeep,enqueue,selected,picked,pick,drag,track:t,lists,change,active,load,index,number,loaded}:Lists & {
  upkeep:Upkeep,enqueue:(track:Track)=>void,selected:boolean,picked:boolean,pick:(id:string,press?:Press)=>void,drag:(track:Track)=>void,
  track:Track,active:number,load:(index:number,t:Track)=>void
  index:number,number:number,loaded:(Track|undefined)[]
}) {
  const duration = t.duration ? Math.floor(t.duration/60)+':'+String(Math.floor(t.duration%60)).padStart(2,'0') : '—'
  const sides = loaded.map((item,i)=>item?.id===t.id ? 'AB'[i] : '').join('')
  // Read when the arrows reach the row, because the focus itself stays on the list.
  const about = [t.name,t.artist,t.bpm && t.bpm.toFixed(1)+' BPM',t.musicalKey,
    sides && tr('încărcată pe {side}',{side:[...sides].join(', ')}),t.missing && absence(t)].filter(Boolean).join(', ')
  // Only the buttons of the current row are reached with Tab, not those of every track.
  const tab = selected ? 0 : -1
  return <div role="row" id={rowId(t.id)} aria-label={about} aria-rowindex={index} aria-selected={selected || picked} className="trackRow" data-loaded={sides} data-missing={!!t.missing} data-away={t.away} data-id={memberId(t)} data-picked={picked} draggable
    onDragStart={e=>{
      e.dataTransfer.effectAllowed = 'copyMove'
      e.dataTransfer.setData('text/plain',t.name)
      drag(t)
    }} onDragEnd={dragged.end} aria-current={selected} onClick={e=>{
    if ((e.target as Element).closest('button,[popover]')) return
    pick(t.id,e)
    e.currentTarget.parentElement?.focus({preventScroll:true})
  }}>
    <div role="gridcell" className="ordinal">{sides ? <><AudioLines size={14}/>{sides}</> : number}</div>
    <div role="gridcell" className="song">
      {t.cover && !t.missing ? <img loading="lazy" alt="" width="28" height="28"
        src={'deckmedia://local/art/'+t.id+'?v='+t.modified}/> :
        <div className="noArt">{t.away==='offline' || t.away==='busy' ? <CloudOff size={15}/> : t.missing ? <FileX2 size={15}/> : <Music2 size={15}/>}</div>}
      <strong title={(t.missing?absence(t)+' · ':'')+(t.filename??t.name)}>{t.name}</strong><Dots track={t}/><Mark track={t}/>
    </div>
    <div role="gridcell" className="artist" title={t.artist??''}>{t.artist || '—'}</div>
    <div role="gridcell" className="album" title={t.album??''}>{t.album || '—'}</div>
    <RateCell track={t} rate={upkeep.rate}/>
    <div role="gridcell" className="tempoCell">{t.bpm?.toFixed(1)??'—'}</div>
    <div role="gridcell" className="keyCell" title={keyTitle(t)}>{t.musicalKey||'—'}</div>
    <div role="gridcell" className="length">{duration}</div>
    <div role="gridcell" className="size">{t.file.size?(t.file.size/1048576).toFixed(1)+' MB':'—'}</div>
    <div role="gridcell" className="assign">
      <RowMenu tab={tab} tracks={[t]} loaded={!!sides} {...{lists,change,upkeep}}/>
      {!!active && <button tabIndex={tab} title={tr('Scoate piesa din playlist')} aria-label={tr('Scoate {name} din playlist',{name:t.name})}
        onClick={()=>void change({action:'remove',id:active,tracks:[memberId(t)]})}><Minus size={14}/></button>}
      <button tabIndex={tab} title={tr('Adaugă în Sidelist')} aria-label={tr('Adaugă {name} în Sidelist',{name:t.name})} disabled={!!t.away}
        onClick={()=>{pick(t.id);enqueue(t)}}><Plus size={14}/></button>
      {['A','B'].map((side,i)=><button key={side} tabIndex={tab} className={side.toLowerCase()}
        data-current={sides.includes(side)} disabled={!!t.away} aria-label={tr('Încarcă {name} pe {side}',{name:t.name,side})}
        title={tr('Încarcă pe deck {side}',{side})} onClick={()=>load(i,t)}>{side}</button>)}
    </div>
  </div>
}
