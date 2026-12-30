import { PanelRight } from 'lucide-react'
import { Headings, SortMenu } from '../library/Headings'
import { Panel, type PanelState } from '../library/Panel'
import { ListMenu, type Opening } from '../library/ListMenu'
import { serverOrder, type Order } from '../library/order'
import { usePicker } from '../advisor/usePicker'
import type { AutoMix } from '../automix/useAutoMix'
import { More, Navigation } from '../connections/Connection'
import { useConnections } from '../connections/connections'
import { useCatalog } from '../connections/useCatalog'
import { coverage, useDistant, useFitting } from '../connections/useDistant'
import type { Glide } from '../audio/glide'
import type { State } from '../extension-sdk'
import { useSelection } from './useSelection'
import { useEffect, useState, useRef } from 'react'
import { LibraryBig, Search, X } from 'lucide-react'
import type { Playlist } from '../sources/desktop'
import type { Track } from '../sources/local'

import { Explorer } from './Explorer'
import { Import, type ImportProps } from './Import'
import { Empty } from '../library/Empty'
import { Harmony } from '../library/Harmony'
import { useShown } from '../library/useShown'
import { Rows } from '../library/Rows'
import { Online } from '../library/Art'
import { useLineup } from '../library/useLineup'
import { Playlists, type Lists } from './Playlists'
import { rowId, TrackRow } from './TrackRow'
import { SelectionBar } from '../library/SelectionBar'
import { useMulti } from '../library/useMulti'
import { useReorder } from '../library/useReorder'
import { dragged } from '../library/dragged'
import type { ListFiles } from './usePlaylists'
import { Missing } from '../library/Missing'
import type { Upkeep } from './useUpkeep'
import type { Finding } from './useFindings'
import type { Ratings } from './useRating'
import type { Pool } from '../library/smart'
import { SmartEditor } from '../library/SmartEditor'
import type { Choices } from './useKeyChoice'
import { tr } from '../language/translate.mjs'
import './library.css'

export function Library({survey,automix,panel,choices,ratings,pool,say,files,dismiss,upkeep,master,configure,snapshot,glide,analyze,covers,found,sounding,blocked,tracks, active, select, load, add, lists, change, loaded, busy, status, gather}: ImportProps & Lists & {
  gather?:()=>void, survey?:()=>void, automix:AutoMix,panel:PanelState,choices:Choices,ratings:Ratings,pool:Pool,say:(text:string)=>void,files:ListFiles,dismiss?:()=>void,upkeep:Upkeep,master:GainNode,configure:(page:string)=>void,snapshot:()=>State,glide:Glide,analyze:boolean,covers:boolean,found:Finding[],sounding:(string|null|undefined)[],
  blocked:(index:number)=>boolean,
  active:number,select:(id:number)=>void,
  loaded:(Track|undefined)[],busy:boolean,status:string,
  tracks: Track[], load: (index: number, track: Track) => void
}) {
  const [filter, setFilter] = useState('')
  const pickFolder = gather ?? (()=>folderPicker.current?.click())
  const folderPicker = useRef<HTMLInputElement>(null)
  const [folder,setFolder] = useState('')
  const [expanded,expand] = useState(true)
  const remote = active===-1
  const lost = active===-2
  const [order,sort] = useState<Order>(null)
  const {sessions} = useConnections()
  // The connection on screen. It matters only while the remote view is open.
  const [place,visit] = useState('')
  const session = sessions.find(item=>item.id===place)
  const fields = session?.orders??[]
  const server = serverOrder(order,fields)
  const source = useCatalog(session,analyze,remote,filter,server)
  const [menu,open] = useState<Opening>()
  usePicker({automix,panel,tracks,lists,sessions,guests:pool.guests,analyze,choices,ratings,loaded,found,sounding,say})
  const lineup = useLineup({tracks,sessions,analyze,panel,automix,say})
  const [side,pair] = useState<number|null>(null)
  const match = side===null ? undefined : sounding[side]
  useEffect(()=>{
    if (remote && !session?.connected) navigate(0)
  },[remote,session?.connected])
  useEffect(()=>{
    if (lost && !tracks.some(track=>track.missing)) navigate(0)
    const known = new Set(tracks.map(track=>track.id))
    if (panel.queue.some(track=>!track.source && !known.has(track.id)))
      panel.set(old=>old.filter(track=>track.source || known.has(track.id)))
  },[tracks,lost])
  function changeOrder(next:Order) {
    if (listRef.current) listRef.current.scrollTop=0
    selection.select('')
    sort(next)
  }
  useEffect(()=>{
    loaded.forEach((track,i)=>{if (track?.source) source.remember(track.id,found[i])})
  },[found,loaded[0]?.id,loaded[1]?.id])
  function navigate(id:number,path='') {
    if (listRef.current) listRef.current.scrollTop = 0
    selection.select('')
    sort(null)
    select(id)
    setFolder(path)
    setFilter('')
  }
  const selected = lists.find(list=>list.id===active)
  // The members of a smart playlist come from its rules, so they cannot be moved or taken out.
  const own = selected?.rules ? undefined : selected
  const [composed,compose] = useState<{list?:Playlist}>()
  const distant = useDistant(remote ? session?.scope : '',side)
  const fitting = useFitting(distant,remote ? match : undefined,choices)
  const {whole,visible} = useShown({tracks,distant,remote:remote && !fitting ? source.tracks : undefined,list:fitting??selected,folder,lost,filter,match,
    order:remote && server && !fitting ? null : order,sessions,analyze,choices,ratings})
  const selection = useSelection(visible,load,blocked)
  const {listRef,notice} = selection
  const multi = useMulti(visible,selection.id,selection.select)
  const current = visible.find(t=>t.id===selection.id)
  const chosen = multi.many.length ? multi.many : current ? [current] : []
  const reorder = useReorder({list:own,free:!order && !filter && !match,moving:chosen,change,say})
  const drag = (track:Track)=>dragged.start(multi.ids.has(track.id) ? multi.many : [track])
  // A filter or an order made here would ask for page after page without filling the screen.
  const partial = !!fitting || remote && !!order && !server
  // What the app has to say, such as why AutoMix stops, is shown over a server too.
  const info = notice || (remote ?
    source.busy && !source.tracks.length?tr('Caut în {name}…',{name:session?.name}):source.error || status || (fitting?coverage(distant,source.total):order && !server?tr('Sortare doar între piesele încărcate'):'') : status)
  return <Online.Provider value={covers}><section className="library">
    <div className="bar">
      <button aria-pressed={expanded} onClick={()=>expand(!expanded)}><LibraryBig size={16}/> Explorer</button>
      {multi.many.length ? <SelectionBar tracks={multi.many} playlist={own} clear={multi.clear} enqueue={panel.addAll} {...{lists,change,upkeep,loaded}}/> : remote ? <Navigation source={source} configure={()=>configure(session!.title)}/> : <>
      <small>{filter || folder || active || match ? visible.length+'/' : ''}{selected ? whole.length : tracks.length}</small>
      {lost && <Missing upkeep={upkeep} tracks={whole.filter(track=>!loaded.some(item=>item?.id===track.id))}/>}
      {window.deckforge && !lost && <Playlists {...{lists,selected,open}} select={navigate}/>}
      </>}
      <label><Search size={16}/><input type="search" value={filter} aria-label={tr('Caută în bibliotecă')} title={tr('Titlu, artist, album, BPM, key')} placeholder={remote?tr('Caută în {name}',{name:session?.name}):tr('Caută…')}
        onChange={e => {
          selection.select('')
          if (listRef.current) listRef.current.scrollTop = 0
          setFilter(e.target.value)
        }}
        onKeyDown={e=>{
          if (e.key==='Enter' && visible.length) {
            selection.select(visible[0].id)
            listRef.current?.focus()
            if (listRef.current) listRef.current.scrollTop = 0
          }
        }}/></label>
      {!remote && <>
      <input hidden ref={folderPicker} type="file" multiple {...{webkitdirectory:''}}
        onChange={e=>{
          if (e.target.files?.length) add(e.target.files)
          e.target.value = ''
        }}/>
      <button className="folder" onClick={pickFolder}>{gather ? tr('Adaugă muzica') : tr('Director')}</button>
      <Import add={add}/>
      </>}
      <Harmony side={side} choose={next=>{selection.select('');pair(next)}} keys={sounding}/>
      <SortMenu order={order} change={changeOrder} remote={remote?fields:undefined}/>
      <button aria-pressed={panel.open} title={tr('Panou lateral')} aria-label={tr('Panou lateral')}
        onClick={()=>panel.expand(!panel.open)}><PanelRight size={16}/></button>
    </div>
    {info && <div className="importStatus" role="status">{(remote?source.busy && !source.tracks.length:busy) && <progress/>}<span>{info}</span>
      {fitting && survey && window.deckforge?.survey && <button onClick={survey}>{tr('Analizează catalogul în fundal')}</button>}
      {info===status && dismiss && <button title={tr('Închide mesajul')} aria-label={tr('Închide mesajul')} onClick={dismiss}><X size={13}/></button>}
    </div>}
    <div className="catalog">
      {expanded && <Explorer menu={open} change={change} sessions={sessions} source={place} connect={item=>{
        if (!item.connected) return configure(item.title)
        visit(item.id)
        navigate(-1)
      }} {...{tracks,lists,active,folder}} select={navigate} choose={path=>navigate(0,path)}/>}
      {!visible.length && <Empty source={remote?source:undefined} filter={filter} playlist={!!selected} smart={!!selected?.rules} deck={match ? 'AB'[side!] : undefined}
        start={tracks.length ? undefined : {folder:pickFolder,add,guide:()=>configure('Tutoriale')}}/>}
      <div ref={listRef} className="list" tabIndex={0} role="grid" aria-label={tr('Piese')} aria-multiselectable aria-rowcount={remote && !fitting && !source.done ? -1 : visible.length+1}
        aria-activedescendant={current && rowId(current.id)} {...reorder.handlers}
        onKeyDown={e=>{
          if (e.target!==e.currentTarget) return
          multi.key(e)
          reorder.key(e)
        }}>
        {!!visible.length && <Headings order={order} change={changeOrder} hint={selection.hint} remote={remote?fields:undefined}/>}
        <Rows list={listRef} tracks={visible} near={remote && !partial && !source.error ? source.more : undefined} draw={(track,i)=><TrackRow key={track.id} index={i+2} number={i+1} selected={track.id===selection.id} picked={multi.ids.has(track.id)} pick={multi.pick} drag={drag}
          enqueue={panel.add} lists={lists} active={own?.id??0} {...{track,change,loaded,upkeep}} load={selection.place}/>}/>
        {remote && !fitting && !!visible.length && !source.done && <div role="row"><div role="gridcell" className="further"><More source={source}/></div></div>}
      </div>
      <Panel {...{change,upkeep,automix,panel,master,lists,tracks,snapshot,configure,glide,say}} stage={{loaded,found,sounding,members:whole,sessions,guests:pool.guests,analyze,choices,ratings,survey}} load={selection.place} playlist={selected} track={current} visit={navigate}/>
    </div>
    {menu && <ListMenu key={menu.at.left+' '+menu.at.top+menu.step} {...{...menu,lists,tracks,change,files,active,lineup}} compose={list=>compose({list})} select={navigate}
      close={()=>open(old=>old===menu ? undefined : old)}/>}
    {composed && <SmartEditor list={composed.list} source={pool} change={change} done={navigate} close={()=>compose(undefined)}/>}
  </section></Online.Provider>
}
