import { useMemo, useState, type ReactNode } from 'react'
import type { Track } from '../sources/local'
import type { Lists } from '../ui/Playlists'
import type { Upkeep } from '../ui/useUpkeep'
import type { Load } from '../library/Queue'
import { LoadButtons } from '../library/LoadButtons'
import { RowMenu } from '../library/RowMenu'
import { plural, tr } from '../language/translate.mjs'
import { ceiling, copy, distorted, pause } from './report'
import { useCheckup } from './useCheckup'
import './checkup.css'

type Props = Lists & {tracks:Track[],upkeep:Upkeep,load:Load,loaded:(Track|undefined)[]}
type Line = {track:Track,note:string,first?:boolean}
const page = 50

function Group({name,hint,lines,count,row}:{name:string,hint:string,lines:Line[],count:number,row:(line:Line)=>ReactNode}) {
  const [limit,more] = useState(page)
  if (!lines.length) return null
  return <details>
    <summary><strong>{name}</strong><small>{count}</small></summary>
    <p>{hint}</p>
    {lines.slice(0,limit).map(row)}
    {lines.length>limit && <button onClick={()=>more(limit+page)}>{tr('Arată mai multe')}</button>}
  </details>
}

// A report about the files of the library. It never changes or deletes them.
export function Checkup({tracks,lists,change,upkeep,load,loaded}:Props) {
  const {findings,active,remaining,failed,toggle} = useCheckup(tracks.length)
  const known = useMemo(()=>new Map(tracks.map(track=>[track.id,track])),[tracks])
  // A track removed meanwhile leaves the report too.
  const lines = <T extends {id:string}>(items:T[],note:(item:T)=>string):Line[]=>items.flatMap(item=>{
    const track = known.get(item.id)
    return track ? [{track,note:note(item)}] : []
  })
  const row = ({track,note,first}:Line)=><div className="sideItem" key={track.id+note} data-first={first}>
    <span title={[track.name,track.artist,track.folder].filter(Boolean).join(' · ')}><strong>{track.name}</strong>
      {track.artist && <small>{track.artist}</small>}<small>{note}</small></span>
    <LoadButtons track={track} load={load}/>
    <RowMenu tracks={[track]} loaded={loaded.some(item=>item?.id===track.id)} {...{lists,change,upkeep}}/>
  </div>
  if (!findings) return <p>{failed ? tr('Nu am putut citi rezultatele verificării.') : tr('Citesc rezultatele…')}</p>
  const total = findings.checked+findings.left
  const left = remaining??findings.left, checked = Math.max(0,total-left)
  const broken = lines(findings.broken,()=>tr('Fișierul nu poate fi decodat'))
  const clipped = lines(findings.clipped,({often})=>distorted(often)), silent = lines(findings.silent,pause)
  const cut = lines(findings.cut,item=>ceiling(item.cut))
  const groups = findings.doubles.map(group=>lines(group,item=>[copy(item),known.get(item.id)?.folder].filter(Boolean).join(' · ')))
    .filter(group=>group.length>1)
  const doubles = groups.flatMap(group=>group.map((line,i)=>({...line,first:!i})))
  const found = broken.length+clipped.length+silent.length+cut.length+doubles.length
  return <div className="checkup">
    <button aria-pressed={active} disabled={!active && !left} onClick={toggle}>{active ? tr('Oprește verificarea') :
      !left ? tr('Toate piesele sunt verificate') : checked ? tr('Continuă verificarea') : tr('Verifică biblioteca')}</button>
    {active && <progress aria-label={tr('Verificare')} value={checked} max={Math.max(1,total)}/>}
    <p role="status">{plural(checked,'o piesă verificată','{count} piese verificate','{count} de piese verificate')}
      {!!left && ' · '+plural(left,'a rămas una','au rămas {count}','au rămas {count}')}</p>
    {!checked && <p>{tr('Fiecare fișier este ascultat o dată, în întregime. Durează câteva secunde pe piesă și poate fi oprită oricând. Este doar un raport: fișierele nu sunt modificate.')}</p>}
    {failed && <p role="alert">{tr('Nu am putut citi rezultatele verificării.')}</p>}
    {!!checked && !left && !found && <p>{tr('Nu am găsit probleme.')}</p>}
    <Group name={tr('Duplicate')} lines={doubles} count={groups.length} row={row}
      hint={tr('Aceeași înregistrare, după titlu, durată și sunet. Prima din grup are cele mai multe date pe secundă, iar cele care par MP3 sunt la urmă.')}/>
    <Group name={tr('Nu pot fi citite')} lines={broken} count={broken.length} row={row} hint={tr('Fișierele sunt goale sau deteriorate.')}/>
    <Group name={tr('Distorsionate')} lines={clipped} count={clipped.length} row={row}
      hint={tr('Vârfurile sunetului sunt retezate des. Se poate auzi ca un hârâit, mai ales tare.')}/>
    <Group name={tr('Liniște lungă')} lines={silent} count={silent.length} row={row} hint={tr('Cel puțin 5 secunde fără sunet.')}/>
    <Group name={tr('Posibil MP3 salvat ca FLAC sau WAV')} lines={cut} count={cut.length} row={row}
      hint={tr('Înaltele se opresc brusc, ca după o compresie. Unele înregistrări sunt făcute așa, deci ascultă înainte de a decide.')}/>
  </div>
}
