import { useContext, useMemo } from 'react'
import { ArrowDownRight, ArrowRight, ArrowUpRight, Plus } from 'lucide-react'
import type { State } from '../extension-sdk'
import { Played } from '../history/useHistory'
import { tr, word } from '../language/translate.mjs'
import { energyTitle } from '../library/Energy'
import { LoadButtons } from '../library/LoadButtons'
import { memberId } from '../library/members'
import type { Load } from '../library/Queue'
import type { Guest, Playlist } from '../sources/desktop'
import type { Track } from '../sources/local'
import type { Finding } from '../ui/useFindings'
import type { Session } from '../connections/store'
import { connections } from '../connections/connections'
import { useGuests } from '../library/useGuests'
import type { Ratings } from '../ui/useRating'
import type { Choices } from '../ui/useKeyChoice'
import { addressed, candidate } from './far'
import { most, propose } from './next'
import { directions, enough, type Direction } from './score'
import { useHeard } from './useHeard'
import { useServers } from './useServers'
import { Why } from './Why'
import './advisor.css'

export type Stage = {loaded:(Track|undefined)[],found:Finding[],sounding:(string|null|undefined)[],members:Track[],
  sessions:Session[],guests:Guest[],analyze:boolean,choices:Choices,ratings:Ratings,survey?:()=>void}
type Props = Stage & {
  tracks:Track[],queue:Track[],playlist?:Playlist,within:boolean,limit:(within:boolean)=>void,
  direction:Direction,steer:(direction:Direction)=>void,configure:(page:string)=>void,
  add:(track:Track)=>void,load:Load,snapshot:()=>State
}

const ways = {keep:{title:word('Constant'),Icon:ArrowRight},raise:{title:word('Urcă'),Icon:ArrowUpRight},
  lower:{title:word('Coboară'),Icon:ArrowDownRight}}
// Proposes what to play after the deck that is heard, and says why.
export function Advisor({loaded,found,sounding,members,sessions,guests,analyze,choices,ratings,survey,tracks,queue,playlist,within,limit,direction,steer,configure,add,load,snapshot}:Props) {
  const {plays,marks} = useContext(Played)
  const heard = useHeard(snapshot)
  const current = heard && loaded[heard.index]
  const own = heard && (found[heard.index].bpm??current?.bpm)
  const bpm = own ? own*heard.rate : undefined
  const key = heard && sounding[heard.index]
  const self = current && memberId(current)
  // Read again once the deck has measured its track.
  const {far,connected} = useServers(sessions,guests,choices,ratings,self+' '+own)
  const energy = current && (tracks.find(({id})=>id===current.id)??far.get(self!)??current).energy
  const inside = within && !!playlist
  // The library comes first, so of two equal copies the local one is proposed.
  const pool = useMemo(()=>inside ? members : [...tracks,...Array.from(far.values(),candidate)],[inside,members,tracks,far])
  // A few more than shown, in case the server no longer has some of them.
  const chosen = useMemo(()=>current && bpm ? propose({current,heard:{bpm,key,energy},tracks:pool,plays,direction,count:most*2,
    skip:new Set([...marks.keys(),...[...queue,...loaded].flatMap(track=>track ? memberId(track) : [])])}) : [],
  [current,bpm,key,energy,direction,pool,plays,marks,queue,loaded])
  const wanted = useMemo<Playlist>(()=>({id:0,name:'',tracks:[],guests:chosen.flatMap(({track})=>far.get(track.id)??[])}),[chosen,far])
  const resolve = useGuests(wanted,sessions,analyze)
  const list = addressed(chosen,far,resolve,most)
  if (!current) return <p>{tr('Încarcă o piesă pe un deck ca să vezi ce se potrivește după ea.')}</p>
  return <div className="advisor">
    <p className="after" title={current.name}>{tr('După deck {side}',{side:'AB'[heard.index]})}{bpm ? ' · '+bpm.toFixed(1)+' BPM' : ''}{key ? ' · '+key : ''}</p>
    <div className="direction" role="group" aria-label={tr('Energia următoarei piese')}>{directions.map(name=>{
      const {title,Icon} = ways[name]
      return <button key={name} aria-pressed={direction===name} onClick={()=>steer(name)}><Icon size={13}/>{tr(title)}</button>
    })}</div>
    {!energy && <p>{tr('Piesa nu are încă energie, deci direcția nu contează.')}{!!window.deckforge?.listen && <>{' '}
      <button className="link" onClick={()=>configure('Generale')}>{tr('Analizează muzica în fundal')}</button></>}</p>}
    {playlist && <label className="within"><input type="checkbox" checked={within} onChange={e=>limit(e.target.checked)}/>
      <span>{tr('Doar din „{name}”',{name:playlist.name})}</span></label>}
    {connected && !inside && <p>{tr('Piese analizate de pe servere: {count}.',{count:far.size})}{!!survey && !!window.deckforge?.survey && <>{' '}
      <button className="link" onClick={survey}>{tr('Analizează catalogul în fundal')}</button></>}</p>}
    {!bpm && <p>{tr('Piesa nu are încă un BPM, deci nu o pot compara.')}</p>}
    {!!bpm && !list.length && <p>{tr('Nicio piesă nouă pentru setul curent nu are tempoul la cel mult 8% distanță.')}</p>}
    {!!list.length && list[0].score<enough && <p>{tr('Nicio potrivire foarte bună. Acestea sunt cele mai apropiate.')}</p>}
    {list.map(item=><div className="sideItem" key={item.track.id}>
      <span title={[item.track.name,item.track.artist].filter(Boolean).join(' · ')}>
        <strong>{item.track.name}</strong>{(item.track.artist || item.track.source) && <small>{[item.track.artist,item.track.source && connections.name(item.track.source)].filter(Boolean).join(' · ')}</small>}<Why title={energyTitle(item.track)}
          choice={{...item.reasons,bpm:item.track.bpm??null,key:item.track.musicalKey??null,energy:item.track.energy??null}}/>
      </span>
      <LoadButtons track={item.track} load={load}/>
      <button disabled={!!item.track.away} title={tr('Adaugă în Sidelist')} aria-label={tr('Adaugă {name} în Sidelist',{name:item.track.name})}
        onClick={()=>add(item.track)}><Plus size={13}/></button>
    </div>)}
  </div>
}
