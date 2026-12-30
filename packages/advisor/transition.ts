import { barline, entry, lengths, type Beat } from '../automix/plan.ts'
import type { Section } from '../audio/sections.mjs'
import { reach, tempoChange } from './score.ts'

// Start and end are the edges of the music, without the silence around it. All times are positions in the track.
export type Leaving = {beat?:Beat,rate:number,duration:number,parts:Section[],end:number,time:number}
export type Coming = {beat?:Beat,duration:number,parts:Section[],start:number,time:number}
export type Advice = {
  // Where the first track is when the second one starts, and where the second one starts from.
  start:number,entry:number,beats:number,
  change:number,
  // The place was chosen by the outro, or only by the end of the music.
  reason:'outro'|'end',
  // The second track becomes full exactly when the first one is gone.
  lands:boolean
}
const bar = 4
// Late advice moves by whole phrases, so it does not change at every bar.
const phrase = 16
// Without an intro the two full tracks should not be heard together for long.
const brief = 16
// At most this much of an intro is skipped. A longer part without bass is music worth hearing, not an intro.
const skipped = 32
// A track moved further than this was placed by hand.
const placed = .05

const largest = (limit:number)=>lengths.filter(length=>length<=limit+.5)

/** When to start the second track and for how long to mix. Undefined when the bars or the tempos do not allow a sure answer. */
export function advise(from:Leaving,to:Coming,usual:number):Advice|undefined {
  if (from.beat?.bar===undefined || to.beat?.bar===undefined) return
  // Left in its second half, the track was already played. It is not the next one.
  if (to.time>to.duration/2) return
  const change = tempoChange(from.beat.bpm*from.rate,to.beat.bpm)
  if (Math.abs(change)>reach) return
  // One beat of the first track, on the first track and on the second one.
  const unit = 60/from.beat.bpm, other = unit/from.rate*(1+change)
  const hand = to.time>=placed
  const first = hand ? to.time : entry(to.start,to.beat)
  const full = to.parts.find(({kind,start})=>kind==='full' && start>first-unit)
  const ahead = full ? (full.start-first)/other : 0
  const known = ahead<=lengths.at(-1)!+skipped
  const lead = known ? ahead : 0
  const outro = from.parts.find(({kind})=>kind==='outro')
  // AutoMix shortens a transition to a third of either track, so a longer one is not promised.
  const most = Math.min(from.duration/3/unit,to.duration/3/other,(to.duration-first)/2/other)
  const soon = from.time+bar*unit
  const wanted = Math.min(most,lead>=lengths[0]-.5 ? lead : to.parts.length && known ? brief : usual)

  function answer(start:number,beats:number,reason:Advice['reason']):Advice {
    const early = full && !hand && lead>beats+.5 && lead<=beats+skipped+.5
    const period = 60/to.beat!.bpm*bar
    // A longer intro is entered later, on a bar.
    const place = early ? to.beat!.bar!+Math.round((full.start-beats*other-to.beat!.bar!)/period)*period : first
    return {start,entry:Math.max(first,place),beats,change,reason,lands:!!full && Math.abs(Math.max(first,place)+beats*other-full.start)<other*2}
  }
  if (outro) {
    const late = Math.max(0,Math.ceil((soon-outro.start)/(phrase*unit)-1e-6))
    const start = outro.start+late*phrase*unit
    const beats = largest(Math.min(wanted,(from.end-start)/unit)).at(-1)
    if (beats) return answer(start,beats,'outro')
  }
  for (const beats of largest(wanted).reverse()) {
    const start = barline(from.beat,from.end-beats*unit)
    if (start>=soon) return answer(start,beats,'end')
  }
}
