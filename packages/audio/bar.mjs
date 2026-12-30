import { harmony, structure } from './barClues.mjs'

// Finds the first beat of the bar. Loudness alone does not tell the four beats apart, so two clues are
// asked: where new sections begin and where the bass and the chords change. Without a clear answer there
// is none, because a wrong bar sounds worse than no bar.
export const beats = 4
const shortest = 32
// How far the best beat must be ahead of the next one. On real tracks the halves of a track, heard alone,
// nearly always agree above this limit, and a grid with a wrong tempo passes it in 5% of the tries.
const ahead = 3
// A song has hundreds of chords and only a few sections, so its chords would always win.
const share = .5

export const wrap = (value,period)=>((value%period)+period)%period

// The beat that stands out, or undefined.
function clearest(scores) {
  const [best,next] = [...scores].sort((a,b)=>b-a)
  return best-next>=ahead ? scores.indexOf(best) : undefined
}

/** @param {{peaks:ArrayLike<number>,bands?:ArrayLike<number>,tones?:ArrayLike<number>}} wave
 * @param {number} seconds @param {{bpm:number,offset:number}} beat @returns {number|undefined} */
export function detectBar({peaks,bands,tones},seconds,beat) {
  const period = 60/beat.bpm
  // A first beat right at the start of the file can land at the end of the previous period.
  const first = beat.offset>.85*period ? -1 : 0
  const count = Math.floor((seconds-beat.offset)/period)-first
  if (!(count>=shortest)) return
  const time = n=>beat.offset+(n+first)*period
  const sections = bands ? structure(peaks,bands,peaks.length/seconds,time,period,count) : [0,0,0,0]
  const chords = (tones?.length ? harmony(tones,time,period,count) : [0,0,0,0]).map(value=>share*value)
  const best = clearest(sections.map((value,i)=>value+chords[i]))
  // Two clues that are both sure of another beat cancel each other.
  const [one,other] = [clearest(sections),clearest(chords)]
  if (best===undefined || one!==undefined && other!==undefined && one!==other) return
  return wrap(time(best),beats*period)
}
