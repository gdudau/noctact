import { Ellipsis, ListMusic, Plus } from 'lucide-react'
import type { Playlist, Change } from '../sources/desktop'
import { below, type Opening } from '../library/ListMenu'
import { tr } from '../language/translate.mjs'

export type Lists = {
  lists:Playlist[]
  change:(action:Change)=>Promise<Playlist[]|undefined>
}

// The commands for the chosen playlist are in the same menu as in the Explorer.
export function Playlists({lists,selected,select,open}:Pick<Lists,'lists'> & {
  selected?:Playlist,select:(id:number)=>void,open:(menu:Opening)=>void
}) {
  return <div className="playlists">
    <ListMusic size={17}/>
    <select aria-label={tr('Playlist')} value={selected?.id??0} onChange={e=>select(+e.target.value)}>
      <option value={0}>{tr('Toate piesele')}</option>
      {lists.map(list=><option key={list.id} value={list.id}>{list.name} ({list.tracks.length})</option>)}
    </select>
    <button title={tr('Playlist nou')} aria-label={tr('Playlist nou')} aria-haspopup="dialog"
      onClick={e=>open({at:below(e),step:'create'})}><Plus size={14}/></button>
    <button title={tr('Comenzi pentru playlist')} aria-label={tr('Comenzi pentru playlist')} aria-haspopup="menu"
      onClick={e=>open({at:below(e),list:selected})}><Ellipsis size={14}/></button>
  </div>
}
