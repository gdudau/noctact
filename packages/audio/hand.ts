import { clampTime } from './visual.mjs'

// A hand on the platter, from the mouse or from a jog wheel. The track stops, follows the hand and
// continues after release. Without decoded sound the movement is silent.
type Media = Pick<HTMLMediaElement,'currentTime'|'paused'|'pause'|'play'>
type Grains = {start:(position:number)=>void,play:(position:number,velocity:number)=>void,stop:()=>void}

// Seconds of music for one turn, like a record at 33⅓ rpm.
export const turn = 1.8
const interval = 10

export function createHand(media:Media,length:()=>number,grains:()=>Grains,now=()=>performance.now()) {
  let held:{time:number,from:number,since:number,resume:boolean}|undefined
  function begin() {
    const duration = length()
    if (held || !(duration>0)) return false
    held = {time:media.currentTime,from:media.currentTime,since:now(),resume:!media.paused}
    grains().start(held.time)
    media.pause()
    return true
  }
  // Fast wheels send up to a thousand steps a second. Sound and position follow in short groups.
  function move(seconds:number) {
    if (!held) return
    held.time = clampTime(held.time+seconds,length())
    const passed = now()-held.since
    if (passed<interval) return
    grains().play(held.from,(held.time-held.from)*1000/Math.min(passed,100))
    media.currentTime = held.from = held.time
    held.since = now()
  }
  function end() {
    if (!held) return
    const {time,resume} = held
    held = undefined
    grains().stop()
    media.currentTime = time
    if (resume && time<length()) media.play().catch(()=>{ /* The deck shows the pause. */ })
  }
  return {begin,move,end,held:()=>!!held,drop() {held = undefined}}
}
export type Hand = ReturnType<typeof createHand>
