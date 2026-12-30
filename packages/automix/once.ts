import { tr } from '../language/translate.mjs'
import type { Plan, Side, Status } from './ports'

type Hands = {
  side:(index:number)=>Side,playing:(index:number)=>boolean,muted:(index:number)=>boolean,hurry:()=>boolean,
  launch:(to:number,from:number)=>void,stop:(reason?:string)=>void,show:(status:Status)=>void
}

// Waits for the moment of a single transition. The Sidelist never changes the decks meanwhile.
export function standBy(plan:Plan,{side,playing,muted,hurry,launch,stop,show}:Hands) {
  const {to} = plan, from = 1-to
  const old = side(from), next = side(to)
  if (old.track?.id!==plan.from || next.track?.id!==plan.id) return stop(tr('Tranziția a fost anulată: s-a schimbat piesa de pe un deck.'))
  if (old.media.ended || old.media.error || next.media.error) return stop(tr('Tranziția a fost anulată: piesa nu mai poate fi redată.'))
  if (!playing(from)) return show(playing(to) ? {phase:'both',side:from} : {phase:'paused',side:from})
  const {media} = old, left = (plan.start-media.currentTime)/media.defaultPlaybackRate
  // A jump past the place would start it anywhere. A late tick is much shorter than this.
  if (!media.loop && left<-1) return stop(tr('Tranziția a fost anulată: ai trecut de locul ei.'))
  if (playing(to)) return show({phase:'both',side:from})
  if (next.media.readyState<1) return show({phase:'loading',side:to,next:next.track.name})
  if (hurry() || !media.loop && left<=0) return launch(to,from)
  show({phase:media.loop ? 'repeat' : 'ready',side:to,next:next.track.name,synced:true,bars:true,
    left:media.loop ? undefined : Math.max(0,Math.ceil(left)),muted:muted(to)})
}
