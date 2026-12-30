import {useContext,useEffect,useMemo,useState} from 'react'
import type {Track} from '../sources/local'
import type {Playlist} from '../sources/desktop'
import {connections} from '../connections/connections'
import {BigArt} from './Art'
import {Note} from './Notes'
import {memberId} from './members'
import {KeyPicker} from './KeyPicker'
import {TagNames,TagPicker} from './Labels'
import {Stars} from './Stars'
import {keyTitle} from './keys'
import {EnergyPicker,energyTitle} from './Energy'
import type {Upkeep} from '../ui/useUpkeep'
import {day} from '../history/plays'
import {Played} from '../history/useHistory'
import { plural, tr } from '../language/translate.mjs'

function Memberships({track,source}:{track:Track,source:string}) {
  const [matches,set] = useState<{name:string,key:string}[]>()
  const [busy,wait] = useState(false)
  const [error,warn] = useState(false)
  const api = useMemo(()=>connections.catalog(source),[source])
  useEffect(()=>()=>{void api?.cancelScan().catch(()=>{})},[api])
  async function check() {
    if (!api) return
    wait(true)
    warn(false)
    try {set(await api.playlists(track.id))}
    catch {warn(true)}
    finally {wait(false)}
  }
  return <>
    <button disabled={busy} onClick={check}>{busy?tr('Verific playlisturile…'):tr('Verifică pe {name}',{name:connections.name(source)})}</button>
    {error && <p role="alert">{tr('Verificarea a eșuat. Verifică sesiunea și accesul.')}</p>}
    {matches?.length===0 && <p>{tr('Niciun playlist găsit.')}</p>}
    {matches?.map(item=><details key={item.key}>
      <summary>{item.name}</summary><Note target={item.key} title={tr('Playlist · {name}',{name:item.name})}/>
    </details>)}
  </>
}

export function Details({track:t,lists,visit,chooseKey,chooseEnergy,rate}:Pick<Upkeep,'chooseKey'|'chooseEnergy'|'rate'> & {track?:Track,lists:Playlist[],visit:(id:number)=>void}) {
  const history = useContext(Played)
  if (!t) return <p>{tr('Selectează o piesă pentru a vedea metadatele și playlisturile.')}</p>
  const memberships = lists.filter(list=>list.tracks.includes(memberId(t)))
  const plays = history.plays.filter(play=>play.key===memberId(t))
  const seconds = Math.floor(t.duration??0)
  const fields = [
    [tr('Artist'),t.artist],[tr('Album'),t.album],['BPM',t.bpm?.toFixed(1)],
    [tr('BPM în etichetă'),t.tagBpm && Math.abs(t.tagBpm-(t.bpm??0))>.05 ? t.tagBpm.toFixed(1) : null],[tr('Key'),keyTitle(t)],[tr('Energie'),energyTitle(t)],
    [tr('Redată'),plays.length ? plural(plays.length,'o dată','de {count} ori','de {count} de ori')+' · '+tr('ultima: {date}',{date:day(plays[0].played)}) : null],
    [tr('Durată'),seconds?Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):null],
    [tr('Mărime'),t.file.size?(t.file.size/1048576).toFixed(1)+' MB':null],
    [tr('Gen'),t.genres],[tr('An'),t.year?.toString()],[tr('Format'),t.format?.toUpperCase()],
    [tr('Bitrate'),t.bitrate?Math.round(t.bitrate/1000)+' kbps':null],
    [tr('Sursă'),connections.name(t.source)],[tr('Director'),t.folder],[tr('Fișier'),t.filename]
  ]
  return <>
    <BigArt track={t}/>
    <b>{t.name}</b>
    <dl>{fields.filter(([,v])=>v).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    <h4>{tr('Rating')}</h4>
    <Stars tracks={[t]} rate={rate}/>
    <h4>{tr('Etichete')}</h4>
    <TagPicker tracks={[t]}/>
    <TagNames/>
    <h4>{tr('Corectează tonalitatea')}</h4>
    <KeyPicker track={t} chooseKey={chooseKey}/>
    {!t.source && <><h4>{tr('Corectează energia')}</h4><EnergyPicker track={t} chooseEnergy={chooseEnergy}/></>}
    {t.source && !memberships.length && <small>{tr('Ratingul, etichetele și tonalitatea aleasă se păstrează doar dacă piesa este într-un playlist local.')}</small>}
    <h4>{tr('Playlisturi')}</h4>
    {memberships.length?memberships.map(list=><button key={list.id} onClick={()=>visit(list.id)}>
      {list.name}
    </button>):<small>{tr('Piesa nu aparține unui playlist local.')}</small>}
    {t.source && !t.away && connections.find(t.source)?.playlists && <Memberships key={t.id} track={t} source={t.source}/>}
  </>
}
