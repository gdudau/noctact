import { createHold, type Part } from './hold.ts'
import { watchLoop, wrapTime } from './loops.mjs'

type Leave = ()=>void
type Wrapped = (back:number)=>void
const pace = 10
// The memory takes over a little before the end of the loop, when both still sound the same.
const ahead = .08
// Without a memory the track jumps back early, so the next turn can be remembered from before its start.
const early = .1
// The silent track is moved until it is this close to what is heard, so leaving the loop is not audible either.
const close = .005
const far = .05
const settled = 150
const samples = 5
const patience = 300

// Loops without an audible join. The repeated sound comes from the memory of the deck, and the track
// follows it in silence, so the screen, SYNC and slip find it where they expect it.
export function createSeam(ctx:BaseAudioContext,media:HTMLMediaElement,source:AudioNode,loading?:Promise<void>,now=()=>performance.now()) {
  const hold = createHold(ctx,media,source,loading)
  let timer:ReturnType<typeof setInterval>|undefined
  let own:number|undefined
  let moved = -Infinity
  // A seek lands late by about the same time, so the next one aims further.
  let lead = 0
  let errors:number[] = []
  let leave:Leave|undefined
  // Tells about the turns that ended since the last look. Whoever changes the loop asks for it first.
  let count = ()=>{}

  function move(time:number) {
    own = time
    moved = now()
    errors = []
    media.currentTime = time
  }
  // True when the silent track is where the sound is.
  function align() {
    if (media.seeking || now()-moved<settled) return false
    const place = hold.place(), error = media.currentTime-place
    if (Math.abs(error)<=far) {
      errors.push(error)
      if (errors.length<samples) return false
      const gap = errors.sort((a,b)=>a-b)[samples>>1]
      errors = []
      if (Math.abs(gap)<close) return true
      lead = Math.max(-far,Math.min(far,lead-gap))
    }
    const next = place+lead
    if (next>=0 && next<media.duration) move(next)
    return false
  }
  function release() {
    clearInterval(timer)
    hold.release()
  }
  media.addEventListener('seeking',()=>{
    const time = media.currentTime
    const mine = own!==undefined && Math.abs(time-own)<.001
    own = undefined
    if (mine && hold.held) return
    hold.release()
    hold.restart(time)
    if (!mine) leave?.()
  })
  media.addEventListener('ratechange',()=>{
    if (hold.held?.rate===media.playbackRate) return
    hold.release()
    hold.restart(media.currentTime+early/2)
  })
  media.addEventListener('play',()=>{if (!hold.held) hold.restart(media.currentTime)})
  media.addEventListener('playing',()=>{if (!hold.held && !hold.known) hold.restart(media.currentTime+early/4)})
  for (const name of ['pause','waiting','emptied']) media.addEventListener(name,()=>{
    // A loop at the very end of the track, and the silent jumps, stop the track without stopping the sound.
    if (hold.held && (media.ended || name==='waiting')) return
    hold.release()
    hold.restart()
  })

  function watch(part:Part,exit:Leave,wrapped:Wrapped) {
    clearInterval(timer)
    if (!hold.able) return watchLoop(media,part,exit,wrapped)
    const length = part.end-part.start
    let turns = 0
    count = ()=>{for (;turns<hold.turns();turns++) wrapped(length)}
    if (hold.held && (hold.held.part.start!==part.start || hold.held.part.end!==part.end) && !hold.hold(part)) hold.release()
    function check() {
      if (hold.held) {
        count()
        align()
        return
      }
      if (media.paused || media.seeking) return
      turns = 0
      const time = media.currentTime
      if (hold.ready(part)) {
        if ((part.end-time)/media.playbackRate<ahead && hold.hold(part)) errors = []
        return
      }
      const lap = hold.fits(part) && part.start>=early ? early : 0
      if (time<part.end-lap) return
      const next = wrapTime(time+lap,part)-lap
      wrapped(time-next)
      move(next)
    }
    function restart() {
      const next = hold.held ? hold.place() : part.start
      if (!hold.held) wrapped(media.currentTime-next)
      move(next)
      media.play().catch(exit)
    }
    leave = ()=>{
      const time = media.currentTime
      if (time<part.start-.002 || time>=part.end) exit()
    }
    timer = setInterval(check,pace)
    media.addEventListener('ended',restart)
    return ()=>{
      leave = undefined
      count = ()=>{}
      clearInterval(timer)
      media.removeEventListener('ended',restart)
      if (!hold.held) return
      // The way out waits a moment for a track that is still being moved.
      const last = now()+patience
      timer = setInterval(()=>{if (align() || now()>last) release()},pace)
    }
  }
  // A loop that is already past its end begins at once, from the memory.
  function take(part:Part) {
    const late = media.currentTime>=part.end
    count()
    if (!hold.held && !late || !hold.hold(part)) return false
    // The turns of the new part are counted by its own watch.
    count = ()=>{}
    moved = now()-settled
    return true
  }
  // What is heard, for everything that measures the rhythm.
  const heard = {
    get paused() {return media.paused},
    get seeking() {return !hold.held && media.seeking},
    get currentTime() {return hold.place()},
    get defaultPlaybackRate() {return media.defaultPlaybackRate},
    get preservesPitch() {return media.preservesPitch}
  }
  return {output:hold.output,watch,take,heard,count:()=>count()}
}
export type Seam = ReturnType<typeof createSeam>
