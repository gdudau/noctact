import { useContext, useEffect, useRef, useSyncExternalStore } from 'react'
import type { AutoMix } from '../automix/useAutoMix'
import { connections } from '../connections/connections'
import { asTrack } from '../connections/model'
import type { Session } from '../connections/store'
import { Played } from '../history/useHistory'
import { tr } from '../language/translate.mjs'
import { append } from '../library/collection'
import { memberId, visitor } from '../library/members'
import type { PanelState } from '../library/Panel'
import type { Guest, Playlist } from '../sources/desktop'
import type { Track } from '../sources/local'
import type { Finding } from '../ui/useFindings'
import type { Choices } from '../ui/useKeyChoice'
import type { Ratings } from '../ui/useRating'
import { candidate } from './far'
import { calm, heading, pick, sway, type Pick } from './pick'
import { useServers } from './useServers'

const pace = 1000
// So long before the end, a track that is still being analysed is not waited for any more.
const late = 60
const nobody:Session[] = []

type Setup = {
  automix:AutoMix,panel:PanelState,tracks:Track[],lists:Playlist[],sessions:Session[],guests:Guest[],analyze:boolean,
  choices:Choices,ratings:Ratings,loaded:(Track|undefined)[],found:Finding[],sounding:(string|null|undefined)[],say:(text:string)=>void
}

// When AutoMix has nothing left to play, it finds the next track and puts it in the Sidelist, where it can still be
// removed. Whatever the person adds there goes first.
export function usePicker(setup:Setup) {
  const {automix:{driver,on,picking},sessions,guests,choices,ratings,loaded,found} = setup
  const active = on && picking.on
  const phase = useSyncExternalStore(driver.watch,()=>driver.read().phase)
  const history = useContext(Played)
  const {far,ready} = useServers(active ? sessions : nobody,guests,choices,ratings,loaded.map(track=>track?.id).join(' '))
  const latest = useRef({...setup,far,ready,history})
  latest.current = {...setup,far,ready,history}
  // The tracks of this run, also those removed from the Sidelist, so none returns.
  const run = useRef({past:[] as Track[],wave:calm,busy:false,told:false})
  useEffect(()=>{
    if (active) run.current = {past:[],wave:calm,busy:false,told:false}
  },[active])
  useEffect(()=>{
    for (const track of loaded) if (active && track && !run.current.past.some(old=>memberId(old)===memberId(track))) run.current.past.push(track)
  },[active,loaded])

  // The address is asked for only now. Undefined when the server no longer has the track.
  async function reach({track}:Pick) {
    const {far,sessions,analyze} = latest.current
    const guest = far.get(track.id)
    if (!guest) return track
    const home = sessions.find(({connected,scope})=>connected && scope && guest.key.startsWith(scope+':'))
    if (!home) return 'offline'
    try {
      const [item] = await connections.catalog(home.id)!.recall([guest.key])
      return item && visitor(guest,asTrack(home.id,item,analyze))
    } catch {
      void connections.verify(home.id)
      return 'offline'
    }
  }
  async function choose(turn:typeof run.current) {
    const {tracks,lists,sessions,loaded,found,sounding,panel,far,ready,history:{plays,marks,current:part},automix:{engine,driver,picking},say} = latest.current
    const index = 1-driver.read().side, current = loaded[index]
    if (!current || !ready) return
    const media = engine.channels[index].media, own = found[index].bpm??current.bpm
    if (!own && !found[index].beatless && media.duration-media.currentTime>late) return
    const list = picking.from ? lists.find(({id})=>id===picking.from) : undefined
    const known = new Map(list ? tracks.map(track=>[track.id,track]) : [])
    const pool = list ? list.tracks.flatMap(id=>known.get(id)??(far.has(id) ? candidate(far.get(id)!) : [])) : [...tracks,...Array.from(far.values(),candidate)]
    const energy = (tracks.find(({id})=>id===current.id)??far.get(memberId(current))??current).energy
    const wave = sway(turn.wave,energy)
    const answers = pick({current,heard:{bpm:own ? own*driver.tempo(index) : null,key:sounding[index],energy},tracks:pool,plays,part,
      skip:new Set([...marks.keys(),...[...turn.past,...panel.queue].map(memberId)]),past:turn.past,direction:heading(picking.shape,wave)})
    for (const answer of answers) {
      const track = await reach(answer)
      // Meanwhile the person may have stopped AutoMix or added a track.
      if (run.current!==turn || driver.read().phase!=='empty' || latest.current.panel.queue.some(item=>!item.missing)) return
      // Without an answer nothing is known about the track, so it may be chosen later.
      if (track==='offline') continue
      turn.past.push(answer.track)
      if (!track) continue
      turn.wave = wave
      return panel.set(old=>append(old,{...track,chosen:answer.choice}))
    }
    // A server that is away for a moment may still bring its tracks back.
    if (answers.length || turn.told || sessions.some(({saved,connected})=>saved && !connected)) return
    turn.told = true
    say(list ? tr('Toate piesele din „{name}” au fost redate. AutoMix se oprește după cea curentă.',{name:list.name}) :
      tr('Nu mai sunt piese neredate. AutoMix se oprește după cea curentă.'))
  }
  useEffect(()=>{
    if (!active || phase!=='empty') return
    const look = ()=>{
      const turn = run.current
      if (turn.busy) return
      turn.busy = true
      void choose(turn).catch(()=>{}).finally(()=>{turn.busy = false})
    }
    look()
    const timer = setInterval(look,pace)
    return ()=>clearInterval(timer)
  },[active,phase])
}
