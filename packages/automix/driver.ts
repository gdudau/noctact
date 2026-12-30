import { tr } from '../language/translate.mjs'
import { createEase } from './ease.ts'
import { barline, barred, blend, describe, edges, entry, middle } from './plan.ts'
import { standBy } from './once.ts'
import type { Plan, Ports, Status } from './ports'
import { createShelf } from './shelf.ts'

type Trip = {to:number,from?:number,moving:boolean,since:number}
const patience = 10000
const off:Status = {phase:'off',side:0}
const goal = (index:number)=>index ? 1 : -1

// Decides what happens next. It is called a few times per second; the sound follows the audio clock.
export function createDriver(ports:Ports) {
  const {side,desk,glide,bass,say,now} = ports
  const watchers = new Set<()=>void>()
  const shelf = createShelf(ports)
  const ease = createEase(ports)
  let status = off
  let trip:Trip|undefined
  let current:number|undefined
  let started = false
  let hurry = false
  let plan:Plan|undefined

  function show(news:Status) {
    const next = plan ? {...news,once:true} : news
    const keys = ['once','phase','side','next','left','synced','bars','muted'] as const
    if (keys.every(key=>status[key]===next[key])) return
    status = next
    watchers.forEach(run=>run())
  }
  const playing = (index:number)=>{
    const {media} = side(index)
    return !media.paused && !media.ended && !media.error
  }
  function stop(reason='') {
    if (status.phase==='off') return
    const cut = trip
    trip = plan = undefined
    ease.stop()
    if (cut) bass.restore()
    if (cut?.moving) glide.stop()
    else if (cut) side(cut.to).media.pause()
    show(off)
    if (reason) say(reason)
  }
  function start() {
    if (status.phase!=='off') return
    shelf.begin()
    const active = [0,1].filter(playing)
    if (!active.length && ![0,1].some(shelf.fresh) && !ports.queue().some(track=>!track.missing))
      return say(tr('Adaugă piese în Sidelist, apoi pornește AutoMix.'))
    trip = undefined
    hurry = false
    started = active.length>0
    current = active.length===1 ? active[0] : undefined
    // The next track must come in from silence.
    if (current!==undefined && glide.read().position!==goal(current)) glide.start(goal(current),3)
    show({phase:'loading',side:current??0})
    tick()
  }
  // One transition, prepared by the person. After it the decks are theirs again.
  function perform(next:Plan) {
    const from = 1-next.to
    if (status.phase!=='off' || !playing(from) || playing(next.to)) return
    trip = undefined
    hurry = false
    plan = next
    current = from
    if (glide.read().position!==goal(from)) glide.start(goal(from),1)
    show({phase:'loading',side:next.to})
    tick()
  }
  const part = (index:number)=>describe(side(index))
  function launch(to:number,from?:number) {
    const {media,track,beat,peaks} = side(to)
    if (!track) return
    const mine:Trip = trip = {to,from,moving:false,since:now()}
    const mix = from===undefined ? undefined : blend(part(from),part(to),plan?.beats??ports.beats())
    const bars = !!mix && barred(part(from!),part(to),mix.synced)
    hurry = false
    ease.stop()
    desk(to)?.reset()
    // A track placed by hand keeps the position chosen for it.
    if (plan) media.currentTime = plan.entry
    else if (shelf.own(track) || media.currentTime<.05) media.currentTime = entry(edges(peaks,part(to).duration).start,mix?.synced ? beat : undefined)
    if (mix?.synced) desk(to)?.sync(bars)
    // The next track comes in without its bass, so the two never pile up.
    const swap = !!mix?.synced && ports.swaps()
    if (swap) bass.hush(to)
    ports.take(track.id)
    show({phase:'mixing',side:to,next:track.name,synced:!!mix?.synced})
    ports.play(to).then(()=>{
      if (trip!==mine) return
      let seconds = 0
      if (from!==undefined && mix && playing(from)) {
        const old = side(from).media
        seconds = Math.min(mix.seconds,Math.max(.5,(old.duration-old.currentTime)/old.defaultPlaybackRate))
        // Starting takes a moment, so the beat is matched again while both are heard.
        if (mix.synced) desk(to)?.sync(bars)
        const {beat:pulse,rate} = part(from)
        if (swap && pulse) bass.swap(from,to,middle(pulse,rate,old.currentTime,seconds))
      } else if (swap) bass.restore()
      mine.moving = true
      glide.start(goal(to),seconds)
    }).catch(()=>{if (trip===mine) giveUp(mine)})
  }
  function giveUp({to,from}:Trip) {
    trip = undefined
    shelf.fail(to)
    desk(to)?.free()
    bass.restore()
    side(to).media.pause()
    if (from!==undefined && playing(from)) glide.start(goal(from),.5)
    if (plan) stop()
  }
  function finish({to,from}:Trip) {
    trip = undefined
    started = true
    current = to
    if (from!==undefined) {
      side(from).media.pause()
      bass.restore()
      shelf.spend(from)
    }
    shelf.spend(to)
    // SYNC held the two together during the transition. Alone, the track returns to its own tempo.
    desk(to)?.free()
    if (plan) stop()
    else ease.start(to)
  }
  function follow(mine:Trip) {
    const {media} = side(mine.to)
    if (media.error) return giveUp(mine)
    if (!mine.moving) {
      if (now()-mine.since>patience) giveUp(mine)
      return
    }
    const {position,target} = glide.read()
    if (media.paused && !media.ended) return stop(tr('AutoMix s-a oprit: ai pus pauză pe deck {side}.',{side:'AB'[mine.to]}))
    if (target===goal(mine.to)) return
    if (target===undefined && Math.abs(position-goal(mine.to))<.01) return finish(mine)
    stop(tr('AutoMix s-a oprit: ai preluat crossfaderul.'))
  }
  // Nothing is heard: at the start, after the end of a track or after a pause made by hand.
  function silent() {
    const last = current===undefined ? undefined : side(current)
    if (started && last && !last.media.ended && !last.media.error) return show({phase:'paused',side:current!})
    const to = [0,1].find(shelf.fresh) ?? (current===undefined ? 0 : 1-current)
    const next = shelf.next(to)
    if (next===null) return stop(tr('AutoMix s-a încheiat: nu mai sunt piese în Sidelist.'))
    if (next && side(to).media.readyState>=1) launch(to)
    else show({phase:'loading',side:to,next:next?.name})
  }
  function tick() {
    if (status.phase==='off') return
    if (trip) return follow(trip)
    if (plan) return standBy(plan,{side,playing,launch,stop,show,hurry:()=>hurry,muted:index=>ports.volume(index)===0})
    const active = [0,1].filter(playing)
    const position = glide.read().position
    // What the audience heard is spent. A track tried only in the headphones is not.
    for (const index of active) if (position*goal(index)>-.95) shelf.spend(index)
    if (active.length===2) return show({phase:'both',side:current??0})
    if (!active.length) return silent()
    started = true
    const [from] = active, to = 1-from
    current = from
    ease.step()
    const next = shelf.next(to)
    if (!next) return show({phase:next===null?'empty':'loading',side:to})
    const {media} = side(from), ahead = side(to)
    if (ahead.media.readyState<1) return show({phase:'loading',side:to,next:next.name})
    const old = part(from)
    const {synced,seconds} = blend(old,part(to),ports.beats())
    const bars = barred(old,part(to),synced)
    const latest = edges(side(from).peaks,old.duration).end-seconds*old.rate
    const left = ((bars ? barline(old.beat!,latest) : latest)-media.currentTime)/old.rate
    // On a bar the start is never early, so the next track opens with its own first beat.
    if (hurry || (!media.loop && left<=(bars ? 0 : .1))) return launch(to,from)
    show({phase:media.loop?'repeat':'ready',side:to,next:next.name,synced,bars,
      left:media.loop?undefined:Math.max(0,Math.ceil(left)),muted:ports.volume(to)===0})
  }
  return {
    start,stop,tick,perform,tempo:ease.goal,
    skip() {
      if (status.phase!=='ready' && status.phase!=='repeat') return
      hurry = true
      tick()
    },
    read:()=>status,
    watch(run:()=>void) {
      watchers.add(run)
      return ()=>{watchers.delete(run)}
    }
  }
}
export type Driver = ReturnType<typeof createDriver>
