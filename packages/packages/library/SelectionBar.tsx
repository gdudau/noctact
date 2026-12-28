import { ListPlus, Minus, Plus, X } from 'lucide-react'
import type { Playlist } from '../sources/desktop'
import type { Track } from '../sources/local'
import type { Lists } from '../ui/Playlists'
import type { Upkeep } from '../ui/useUpkeep'
import { memberId } from './members'
import { RowMenu } from './RowMenu'
import { plural, tr } from '../language/translate.mjs'

const most = 200

// Commands for several rows. It takes the place of the playlist controls, so the list does not move.
export function SelectionBar({tracks,playlist,lists,change,upkeep,loaded,enqueue,clear}:Lists & {
  tracks:Track[],playlist?:Playlist,upkeep:Upkeep,loaded:(Track|undefined)[],
  enqueue:(tracks:Track[])=>void,clear:()=>void
}) {
  const local = !tracks.some(track=>track.source)
  const busy = loaded.some(item=>tracks.some(track=>track.id===item?.id))
  return <div className="selectionBar" role="group" aria-label={tr('Piese selectate')}>
    <strong role="status">{plural(tracks.length,'O piesă selectată','{count} piese selectate','{count} de piese selectate')}</strong>
    {window.deckforge && <RowMenu {...{tracks,lists,change,upkeep}} loaded={busy}>
      <ListPlus size={15}/>{local ? tr('Rating, etichete, playlist și eliminare') : tr('Rating, etichete și playlist')}</RowMenu>}
    <button disabled={tracks.length>most} title={tracks.length>most ? tr('Cel mult {count} de piese o dată',{count:most}) : tr('Adaugă selecția în Sidelist')}
      onClick={()=>enqueue(tracks)}><Plus size={15}/>Sidelist</button>
    {playlist && <button title={tr('Scoate selecția din „{name}”. Piesele rămân în bibliotecă.',{name:playlist.name})}
      onClick={()=>void change({action:'remove',id:playlist.id,tracks:tracks.map(memberId)})}><Minus size={15}/>{tr('Scoate din playlist')}</button>}
    <button title={tr('Renunță la selecție · Esc')} aria-label={tr('Renunță la selecție')} onClick={clear}><X size={15}/></button>
  </div>
}
