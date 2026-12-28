import type { Track } from '../sources/local'
import { connections } from '../connections/connections'
import { Import } from './Import'
import { Ticker } from './Ticker'
import type { Ending } from './ending'
import { tr } from '../language/translate.mjs'

// The sign that players use for taking the disc out.
const Eject = ()=><svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
  <path d="M12 3 21 14H3z"/><rect x="3" y="17" width="18" height="4" rx="1"/></svg>

export function DeckTitle({id,track,playing,bpm,ending,add,eject,hint}:{
  id:string,track?:Track,playing:boolean,bpm?:number,ending:Ending,add:(files:FileList)=>void,eject:()=>void,hint:(text:string,action:string)=>string
}) {
  return <div className="deckTitle" data-playing={playing} data-ending={ending}>
    <b>{id}</b>
    <div className="trackInfo">
      <Ticker strong text={track?.name ?? tr('Deck {id} liber',{id})}/>
      <Ticker text={track ? (playing?tr('Redare'):tr('Pe pauză'))+(track.source?' · '+connections.name(track.source):'')+(track.artist?' · '+track.artist:'') : tr('Trage o piesă aici')}/>
    </div>
    <div className="bpm" title={tr('Tempo estimat')}>
      {bpm ? bpm.toFixed(1) : '—'}<small>{tr('BPM')}</small>
    </div>
    <Import add={add} deck/>
    <button className="eject" disabled={!track} aria-label={tr('Scoate piesa de pe deck {id}',{id})}
      title={hint(tr('Scoate piesa de pe deck. Rămâne în bibliotecă.'),'unload')} onClick={eject}><Eject/></button>
    <span className="quiet" role="status">{ending && tr('Deck {id} se termină în mai puțin de {time}.',{id,time:ending==='last' ? '0:10' : '0:30'})}</span>
  </div>
}
