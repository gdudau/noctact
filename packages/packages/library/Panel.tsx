import {useState} from 'react'
import {ListMusic,Disc3,Grid2X2,Timer,NotebookPen,Info,Puzzle,History as HistoryIcon} from 'lucide-react'
import type {Track} from '../sources/local'
import type {Playlist} from '../sources/desktop'
import type {Lists} from '../ui/Playlists'
import type {Upkeep} from '../ui/useUpkeep'
import {Notes} from './Notes'
import {Details} from './Details'
import {Queue,Remixes,type Load} from './Queue'
import {Samplers} from '../samplers/Samplers'
import {dragged} from './dragged'
import {append} from './collection'
import {useQueue} from '../session/useQueue'
import type {Find} from '../session/useFinder'
import {AutoMixPanel} from '../automix/AutoMix'
import type {AutoMix} from '../automix/useAutoMix'
import {HistoryPanel} from '../history/HistoryPanel'
import {Shelf} from '../extension-client/Shelf'
import type {Glide} from '../audio/glide'
import type {State} from '../extension-sdk'
import { tr, word } from '../language/translate.mjs'
import './panel.css'

const tabs = [
  ['Sidelist',ListMusic],[word('Remixuri'),Disc3],[word('Samplere'),Grid2X2],
  [word('Automatisme'),Timer],[word('Note'),NotebookPen],[word('Metadate'),Info],
  [word('Extensii'),Puzzle],[word('Istoric'),HistoryIcon]
] as const

export function usePanel(online:string[],find:Find) {
  const [open,expand] = useState(true)
  const [tab,choose] = useState(0)
  const [queue,set] = useQueue(find,online)
  function add(track:Track) {
    if (track.away) return
    set(old=>append(old,track))
    expand(true)
    choose(0)
  }
  function addAll(tracks:Track[]) {
    set(old=>{
      const known = new Set(old.map(track=>track.id))
      return [...old,...tracks.filter(track=>!track.away && !known.has(track.id))]
    })
    expand(true)
    choose(0)
  }
  return {addAll,open,expand,tab,choose,queue,set,add,online,find}
}

export type PanelState = ReturnType<typeof usePanel>

export function Panel({change,upkeep,automix,panel,track,tracks,playlist,lists,visit,load,master,snapshot,configure,glide,say}:{
  change:Lists['change'],automix:AutoMix,upkeep:Upkeep,panel:PanelState,track?:Track,tracks:Track[],playlist?:Playlist,
  lists:Playlist[],visit:(id:number)=>void,load:Load,master:GainNode,
  snapshot:()=>State,configure:(page:string)=>void,glide:Glide,say:(text:string)=>void
}) {
  const {tab,choose,queue,set,add,online,open,find} = panel
  return <aside className="sidePanel" aria-label={tr('Panou bibliotecă')} hidden={!open}
    onDragOver={e=>{if (dragged.peek().length) e.preventDefault()}} onDrop={e=>{
      if (!dragged.peek().length) return
      e.preventDefault()
      e.stopPropagation()
      panel.addAll(dragged.take())
    }}>
    <div role="tablist" aria-label={tr('Instrumente')}>
      {tabs.map(([name,Icon],i)=><button key={name} title={i===3 && automix.on ? tr('AutoMix este pornit') : tr(name)} aria-label={tr(name)} data-live={i===3 && automix.on}
        role="tab" id={'tool'+i} aria-selected={tab===i} tabIndex={i===tab?0:-1}
        onKeyDown={e=>{
          if (!['ArrowLeft','ArrowRight'].includes(e.key)) return
          e.preventDefault()
          const next=(i+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length
          choose(next)
          document.getElementById('tool'+next)?.focus()
        }} onClick={()=>choose(i)}>
        <Icon size={15}/>{i===tab && tr(name)}
      </button>)}
    </div>
    <div role="tabpanel" aria-labelledby={'tool'+tab}>
      {open && tab===0 && <Queue {...{track,queue,set,load,add}}/>}
      {open && tab===1 && (track?<Remixes key={track.id} {...{track,tracks,load,add}}/>:<p>{tr('Selectează o piesă.')}</p>)}
      <div hidden={tab!==2}><Samplers {...{track,master,online,find}}/></div>
      {open && tab===3 && <AutoMixPanel {...automix} extensions={()=>choose(6)}/>}
      {open && tab===4 && <Notes {...{track,playlist}}/>}
      {open && tab===5 && <Details {...{track,lists,visit}} chooseKey={upkeep.chooseKey} rate={upkeep.rate}/>}
      <div hidden={tab!==6}><Shelf visible={open && tab===6} {...{tracks,queue,load,snapshot,glide,say}}
        enqueue={track=>set(old=>append(old,track))} configure={()=>configure('Extensii')}/></div>
      {open && tab===7 && <HistoryPanel {...{tracks,add,change}}/>}
    </div>
  </aside>
}
