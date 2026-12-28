import {useEffect,useState} from 'react'
import {ArrowUp,ArrowDown,X,Plus} from 'lucide-react'
import type {Track} from '../sources/local'
import {connections} from '../connections/connections'
import {asTrack} from '../connections/model'
import {move,versions,title} from './collection'
import {Mark} from '../history/Mark'
import { tr } from '../language/translate.mjs'

export type Load = (index:number,track:Track)=>void
function Entry({track,load}:{track:Track,load:Load}) {
  return <>
    <span title={[track.name,track.artist].filter(Boolean).join(' · ')}>
      <strong>{track.name}</strong><small>{track.artist|| connections.name(track.source)}</small>
    </span>
    <Mark track={track}/>
    {['A','B'].map((side,i)=><button key={side} className={side.toLowerCase()}
      title={tr('Încarcă pe {side}',{side})} aria-label={tr('Încarcă {name} pe {side}',{name:track.name,side})} onClick={()=>load(i,track)}>{side}</button>)}
  </>
}

export function Queue({queue,set,track,add,load}:{
  queue:Track[],set:(items:Track[])=>void,track?:Track,add:(t:Track)=>void,load:Load
}) {
  const included = queue.some(t=>t.id===track?.id)
  return <>
    <button disabled={!track||included} onClick={()=>track && add(track)}>
      <Plus size={14}/>{included?tr('Deja în Sidelist'):tr('Adaugă selecția')} · {queue.length}
    </button>
    {!queue.length && <p>{tr('Pregătește următoarele piese cu + din tabel. Lista revine la pornire dacă restaurarea sesiunii este activă în Setări.')}</p>}
    {queue.map((t,i)=><div className="sideItem" key={t.id}>
      <Entry track={t} load={load}/>
      <button title={tr('Mută sus')} aria-label={tr('Mută {name} mai sus',{name:t.name})} disabled={!i} onClick={()=>set(move(queue,i,i-1))}><ArrowUp size={13}/></button>
      <button title={tr('Mută jos')} aria-label={tr('Mută {name} mai jos',{name:t.name})} disabled={i===queue.length-1} onClick={()=>set(move(queue,i,i+1))}><ArrowDown size={13}/></button>
      <button title={tr('Scoate din Sidelist')} aria-label={tr('Scoate {name} din Sidelist',{name:t.name})} onClick={()=>set(queue.filter(x=>x.id!==t.id))}><X size={13}/></button>
    </div>)}
  </>
}

export function Remixes({track,tracks,load,add}:{
  track:Track,tracks:Track[],load:Load,add:(t:Track)=>void
}) {
  const [remote,set] = useState<Track[]>()
  const [error,warn] = useState(false)
  useEffect(()=>{
    const {source} = track
    if (!source || !connections.find(source)?.related) return
    let stale = false
    const timer=setTimeout(()=>{
      connections.catalog(source)?.related(title(track.name)).then(result=>{
        if (!stale) set(result.tracks.map(item=>asTrack(source,item,!!track.analyze)))
      }).catch(()=>{if (!stale) warn(true)})
    },300)
    return ()=>{stale=true;clearTimeout(timer)}
  },[track.id,track.name,track.source,track.analyze])
  const place = connections.name(track.source)
  if (track.source && !connections.find(track.source)?.related) return <p>{tr('{place} nu oferă căutarea de versiuni.',{place})}</p>
  if (error) return <p>{tr('Căutarea pe {place} a eșuat.',{place})}</p>
  if (track.source && !remote) return <p>{tr('Caut versiuni pe {place}…',{place})}</p>
  const matches = versions(track,remote??tracks)
  return <>
    <strong>{title(track.name)}</strong>
    <p>{track.source?tr('Variante după titlu și artist în primele 100 de rezultate {place}.',{place}):tr('Variante după titlu și artist.')}</p>
    {!matches.length && <small>{tr('Nicio altă versiune găsită.')}</small>}
    {matches.map(t=><div className="sideItem" key={t.id}>
      <Entry track={t} load={load}/>
      <button title={tr('Adaugă în Sidelist')} aria-label={tr('Adaugă {name} în Sidelist',{name:t.name})} onClick={()=>add(t)}><Plus size={14}/></button>
    </div>)}
  </>
}
