import { useMemo, useState, type DragEvent } from 'react'
import { ChevronRight, Ellipsis, FileX2, Folder, ListFilter, ListMusic, LibraryBig, Server } from 'lucide-react'
import type { Track } from '../sources/local'
import type { Change, Playlist } from '../sources/desktop'
import type { Session } from '../connections/store'
import { folders, type Branch } from '../sources/folders'
import { dragged } from '../library/dragged'
import { members } from '../library/members'
import { below, pointed, type Opening } from '../library/ListMenu'
import { onDevice } from '../sources/device'
import { tr } from '../language/translate.mjs'
import './explorer.css'

type Selection = {folder:string,choose:(path:string)=>void}
function Tree({nodes,folder,choose}:Selection & {nodes:Map<string,Branch>}) {
  const [closed,set] = useState<string[]>([])
  return [...nodes.values()].sort((a,b)=>a.name.localeCompare(b.name)).map(root=>{
    let node = root
    while (node.children.size===1) {
      const child = [...node.children.values()][0]
      if (child.count!==node.count) break
      node = child
    }
    const {name,path,count,children} = node
    const open = !closed.includes(path)
    return <div key={path}>
      <div className="folderLine">
        {!!children.size && <button aria-label={tr('Subdirectoare {name}',{name})} aria-expanded={open}
          onClick={()=>set(open?[...closed,path]:closed.filter(x=>x!==path))}><ChevronRight size={13}/></button>}
        <button title={path} aria-pressed={folder===path} onClick={()=>choose(path)}>
          <Folder size={14}/><span>{name}</span><small>{count}</small>
        </button>
      </div>
      {open && !!children.size && <div className="subtree"><Tree nodes={children} {...{folder,choose}}/></div>}
    </div>
  })
}

const state = ({connected,saved,busy,error}:Session)=>
  connected?tr('Online'):busy?tr('Verific…'):saved?tr('Indisponibil'):error?tr('Reconectare'):tr('Conectare')

export function Explorer({menu,connect,change,sessions,source,tracks,lists,active,select,folder,choose}:Selection & {
  menu:(menu:Opening)=>void,connect:(session:Session)=>void,change:(action:Change)=>unknown,sessions:Session[],source?:string,
  tracks:Track[], lists:Playlist[], active:number, select:(id:number)=>void
}) {
  const nodes = useMemo(()=>folders(tracks),[tracks])
  const lost = useMemo(()=>tracks.filter(track=>track.missing).length,[tracks])
  const target = (id:number)=>({
    onDragOver:(e:DragEvent<HTMLElement>)=>{
      if (!dragged.peek().length) return
      e.preventDefault()
      e.dataTransfer.dropEffect = 'copy'
      e.currentTarget.dataset.over = 'true'
    },
    onDragLeave:(e:DragEvent<HTMLElement>)=>{delete e.currentTarget.dataset.over},
    onDrop:(e:DragEvent<HTMLElement>)=>{
      delete e.currentTarget.dataset.over
      if (!dragged.peek().length) return
      e.preventDefault()
      e.stopPropagation()
      void change({action:'add',id,...members(dragged.take())})
    }
  })
  return <nav className="explorer" aria-label="Explorer">
    <button aria-pressed={!folder&&!active} onClick={()=>select(0)}>
      <LibraryBig size={14}/>{tr('Toate piesele')}<small>{tracks.length}</small>
    </button>
    {!!lost && <button className="lost" aria-pressed={active===-2} title={tr('Piese ale căror fișiere au fost mutate, șterse sau sunt pe un disc deconectat')}
      onClick={()=>select(-2)}><FileX2 size={14}/>{tr('Fișiere lipsă')}<small>{lost}</small></button>}
    {sessions.map(session=><button className="serverLink" key={session.id} aria-pressed={active===-1 && source===session.id}
      title={session.error||session.name} onClick={()=>connect(session)}>
      <Server size={14}/><span>{session.name.replace(session.title+' · ','')}</span><small>{state(session)}</small>
    </button>)}
    {lists.map(list=><div className="listLine" key={list.id}>
      <button {...(list.rules ? {} : target(list.id))} title={list.name} aria-pressed={active===list.id} onClick={()=>select(list.id)}
        onContextMenu={e=>pointed(e,at=>menu({at,list}))}>
        {list.rules ? <ListFilter size={14}/> : <ListMusic size={14}/>}<span>{list.name}</span><small>{list.tracks.length}</small></button>
      <button className="more" title={tr('Comenzi pentru playlist')} aria-label={tr('Acțiuni pentru {name}',{name:list.name})} aria-haspopup="menu"
        onClick={e=>menu({at:below(e),list})}><Ellipsis size={14}/></button>
    </div>)}
    <h2>{tr('Directoare')}</h2>
    {nodes.size ? <Tree {...{nodes,folder,choose}}/> : <small>{onDevice() ? tr('Adaugă muzica') : tr('Importă un director')}</small>}
  </nav>
}
