import { useState } from 'react'
import type { Playlist, Program } from '../sources/desktop'
import type { Track } from '../sources/local'
import { programs } from './programs'
import { plural, tr } from '../language/translate.mjs'

export function NameForm({save,cancel,start=''}:{save:(name:string)=>Promise<void>,cancel:()=>void,start?:string}) {
  const [name,edit] = useState(start)
  return <form onSubmit={e=>{e.preventDefault();void save(name)}}>
    <input aria-label={tr('Nume playlist')} placeholder={tr('Nume playlist')} required maxLength={80}
      value={name} onFocus={e=>e.target.select()} onChange={e=>edit(e.target.value)}/>
    <div><button type="button" onClick={cancel}>{tr('Renunță')}</button>
      <button type="submit" disabled={!name.trim()}>{tr('Salvează')}</button></div>
  </form>
}

export function Removal({tracks,lists,confirm,cancel}:{
  tracks:Track[],lists:Playlist[],confirm:()=>void,cancel:()=>void
}) {
  const ids = new Set(tracks.map(track=>track.id))
  const used = lists.filter(list=>!list.rules && list.tracks.some(id=>ids.has(id)))
  const count = tracks.length
  return <>
    <p><b>{plural(count,'Elimini „{name}” din bibliotecă?','Elimini {count} piese din bibliotecă?',
      'Elimini {count} de piese din bibliotecă?',{name:tracks[0].name})}</b>{' '}
      {plural(count,'Se pierd reperele, grila corectată, ratingul, etichetele și nota. Fișierul audio rămâne pe disc.',
        'Se pierd reperele, grilele corectate, ratingurile, etichetele și notele. Fișierele audio rămân pe disc.',
        'Se pierd reperele, grilele corectate, ratingurile, etichetele și notele. Fișierele audio rămân pe disc.')}
      {used.length===1 && ' '+tr('Dispare și din playlistul {name}.',{name:used[0].name})}
      {used.length>1 && ' '+plural(used.length,'','Dispare și din {count} playlisturi.','Dispare și din {count} de playlisturi.')}</p>
    <div><button onClick={cancel}>{tr('Renunță')}</button>
      <button className="danger" onClick={confirm}>{tr('Elimină')}</button></div>
  </>
}

export function ProgramStep({choose,cancel}:{choose:(program:Program)=>void,cancel:()=>void}) {
  return <>
    {(Object.keys(programs) as Program[]).map(id=><button key={id} className="program" role="menuitem" onClick={()=>choose(id)}>
      <span><b>{programs[id].name}</b><small>{tr(programs[id].help)}</small></span></button>)}
    <div><button onClick={cancel}>{tr('Renunță')}</button></div>
  </>
}
