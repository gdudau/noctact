import { useContext, useState } from 'react'
import { ListPlus, Plus, Trash2 } from 'lucide-react'
import { plural, tr } from '../language/translate.mjs'
import type { Track } from '../sources/local'
import type { Lists } from '../ui/Playlists'
import { Why } from '../advisor/Why'
import { asList, day, hour, reason, sets, type Play } from './plays'
import { Played } from './useHistory'
import './history.css'

const shown = 30

function Entries({items,tracks,add}:{items:Play[],tracks:Track[],add:(track:Track)=>void}) {
  return items.map(play=>{
    const why = reason(play)
    const track = play.source ? undefined : tracks.find(item=>item.id===play.key)
    return <div className="sideItem" key={play.id}>
      <time>{hour(play.played)}</time>
      <span title={[play.name,play.artist].filter(Boolean).join(' · ')}><strong>{play.name}</strong>
        {play.artist && <small>{play.artist}</small>}
        {why && <><small>{tr('Aleasă de AutoMix')}</small><Why choice={why}/></>}</span>
      {track && <button title={tr('Adaugă în Sidelist')} aria-label={tr('Adaugă {name} în Sidelist',{name:play.name})}
        onClick={()=>add(track)}><Plus size={13}/></button>}
    </div>
  })
}

export function HistoryPanel({tracks,add,change}:Pick<Lists,'change'> & {tracks:Track[],add:(track:Track)=>void}) {
  const {plays,current,edit} = useContext(Played)
  const [limit,more] = useState(shown)
  // A number for one set, all for the whole history.
  const [asked,ask] = useState<number|'all'>()
  const groups = sets(plays)
  const known = (id:string)=>tracks.some(track=>track.id===id)
  const sure = (text:string,part?:number)=><p className="historySure" role="alert">{text}
    <button onClick={()=>ask(undefined)}>{tr('Renunță')}</button>
    <button className="danger" onClick={()=>{edit('delete',part);ask(undefined)}}>{tr('Șterge')}</button></p>
  return <div className="history">
    <div className="historyTools">
      <button disabled={current===null} title={tr('Închide setul curent. Marcajele „deja redată” dispar, iar istoricul rămâne.')}
        onClick={()=>edit('close')}>{tr('Începe un set nou')}</button>
      <button disabled={!plays.length} onClick={()=>ask('all')}>{tr('Șterge istoricul')}</button>
    </div>
    {asked==='all' && sure(tr('Ștergi tot istoricul?'))}
    {!plays.length && <p>{tr('O piesă intră în istoric după 30 de secunde auzite în mix. Ascultarea doar în căști nu se pune.')}</p>}
    {groups.slice(0,limit).map(({part,items},i)=>{
      const date = day(items[0].played), list = asList(items,known)
      return <details key={part} open={!i}>
        <summary><strong>{date}</strong><small>{part===current ? tr('Setul curent')+' · ' : ''}{plural(items.length,'o piesă','{count} piese','{count} de piese')}</small></summary>
        <div className="historyTools">
          {window.deckforge && <button disabled={!list.tracks.length}
            onClick={()=>void change({action:'create',name:tr('Set {date}',{date}),...list})}><ListPlus size={13}/>{tr('Salvează ca playlist')}</button>}
          <button title={tr('Șterge setul din istoric')} aria-label={tr('Șterge setul din istoric')} onClick={()=>ask(part)}><Trash2 size={13}/></button>
        </div>
        {asked===part && sure(tr('Ștergi acest set din istoric?'),part)}
        <Entries {...{items,tracks,add}}/>
      </details>
    })}
    {groups.length>limit && <button onClick={()=>more(limit+shown)}>{tr('Mai multe seturi')}</button>}
  </div>
}
