import { createContext, useEffect, useMemo, useRef, useState } from 'react'
import { gains } from '../audio/curve.mjs'
import type { Engine } from '../audio/engine'
import { tr } from '../language/translate.mjs'
import { memberId } from '../library/members'
import { memory } from '../session/memory'
import { usual } from '../session/session'
import type { Track } from '../sources/local'
import { createEar } from './ear'
import { marks, silent, type Log } from './plays'

export type History = Log & {marks:Map<string,number>,edit:(action:'close'|'delete',part?:number)=>void}
export const Played = createContext<History>({...silent,marks:new Map(),edit:()=>{}})

const pace = 1000

export function useHistory(engine:Engine,loaded:(Track|undefined)[],warn:(text:string)=>void):History {
  const [log,set] = useState<Log>(silent)
  const latest = useRef({loaded,warn})
  latest.current = {loaded,warn}
  const desktop = window.deckforge
  const failed = ()=>latest.current.warn(tr('Nu am putut actualiza istoricul.'))
  useEffect(()=>{
    void desktop?.history().then(set).catch(failed)
    const listen = createEar((track,at)=>{
      const {name,source,artist=null,album=null,duration=null,chosen} = track
      const play = {key:memberId(track),source:source??null,name,artist,album,duration,chosen:chosen ? JSON.stringify(chosen) : null}
      if (desktop) desktop.played({...play,at}).then(set).catch(failed)
      // Without the desktop the history lasts as long as the page.
      else set(({plays,current})=>{
        const part = current??(plays[0]?.part??0)+1
        return {current:part,plays:[{...play,id:(plays[0]?.id??0)+1,part,played:at},...plays]}
      })
    })
    const timer = setInterval(()=>{
      const {A,B} = {...usual,...memory.state.levels}
      const sides = gains(engine.glide.read().position)
      // Listening in the headphones with the fader down is not playing.
      listen(engine.channels.map(({media},i)=>({track:latest.current.loaded[i],
        audible:!media.paused && !media.ended && [A,B][i]>2 && sides[i]>.15,
        duration:Number.isFinite(media.duration) ? media.duration : 0})),performance.now(),Date.now())
    },pace)
    return ()=>clearInterval(timer)
  },[engine,desktop])
  function edit(action:'close'|'delete',part?:number) {
    if (desktop) return void desktop.editHistory(action,part).then(set).catch(failed)
    set(old=>action==='close' ? {...old,current:null} : part===undefined ? silent :
      {plays:old.plays.filter(play=>play.part!==part),current:old.current===part ? null : old.current})
  }
  return useMemo(()=>({...log,marks:marks(log),edit}),[log])
}
