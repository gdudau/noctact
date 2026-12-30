import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Picking } from '../advisor/pick'
import type { Engine } from '../audio/engine'
import { memory } from '../session/memory'
import { usual } from '../session/session'
import type { Track } from '../sources/local'
import type { Wave } from '../ui/useWave'
import { createDriver } from './driver'
import type { Desk } from './ports'

export type Auto = {
  engine:Engine,desks:(Desk|undefined)[],loaded:(Track|undefined)[],waves:Wave[],
  load:(index:number,track:Track)=>void,say:(text:string)=>void,beats:number,resize:(beats:number)=>void,
  swap:boolean,setSwap:(swap:boolean)=>void,picking:Picking,setPicking:(picking:Picking)=>void
}
const pace = 200

export function useAutoMix(auto:Auto,queue:Track[],set:(change:(old:Track[])=>Track[])=>void) {
  const latest = useRef({auto,queue,set})
  latest.current = {auto,queue,set}
  const [driver] = useState(()=>{
    const {engine} = auto
    return createDriver({
      side:index=>{
        const {loaded,waves} = latest.current.auto
        const track = loaded[index], wave = waves[index]
        // Right after a load the wave can still belong to the previous track.
        return {media:engine.channels[index].media,track,...(track && wave.id===track.id && {beat:wave.beat,peaks:wave.peaks})}
      },
      desk:index=>latest.current.auto.desks[index],
      queue:()=>latest.current.queue,
      take:id=>latest.current.set(old=>old.some(track=>track.id===id) ? old.filter(track=>track.id!==id) : old),
      load:(index,track)=>latest.current.auto.load(index,track),
      play:engine.play,
      glide:engine.glide,
      bass:engine.bass,
      swaps:()=>latest.current.auto.swap,
      volume:index=>({...usual,...memory.state.levels})[index?'B':'A'],
      beats:()=>latest.current.auto.beats,
      say:text=>latest.current.auto.say(text),
      now:()=>performance.now()
    })
  })
  // Only the switch itself matters here. The parts that show the details follow the driver on their own.
  const on = useSyncExternalStore(driver.watch,()=>driver.read().phase!=='off')
  useEffect(()=>{
    if (!on) return
    const timer = setInterval(driver.tick,pace)
    return ()=>clearInterval(timer)
  },[on,driver])
  const toggle = ()=>on ? driver.stop() : driver.start()
  const {engine,picking,setPicking} = auto
  return {engine,picking,setPicking,driver,on,toggle,skip:driver.skip,beats:auto.beats,resize:auto.resize,swap:auto.swap,setSwap:auto.setSwap}
}
export type AutoMix = ReturnType<typeof useAutoMix>
