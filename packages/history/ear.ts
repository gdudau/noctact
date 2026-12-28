import type { Track } from '../sources/local'

export type Side = {track?:Track,audible:boolean,duration:number}
const enough = 30
const longest = 2.5

// Half of a short track is enough. A track that was only tried for a moment does not count.
export const need = (duration:number)=>duration>0 ? Math.min(enough,duration/2) : enough

// Adds up how long each loaded track was heard by the audience and reports it once.
export function createEar(report:(track:Track,at:number)=>void) {
  const sides = [0,1].map(()=>({track:undefined as Track|undefined,seconds:0,at:0,done:false,audible:false}))
  let last = 0
  // now measures time, wall is the hour written in the history.
  return (next:Side[],now:number,wall:number)=>{
    // After the computer slept the pause was not music.
    const step = Math.min(longest,Math.max(0,(now-last)/1000))
    last = now
    next.forEach(({track,audible,duration},i)=>{
      const side = sides[i]
      if (side.track!==track) Object.assign(side,{track,seconds:0,at:0,done:false,audible:false})
      if (track && audible) {
        side.at ||= wall
        if (side.audible) side.seconds += step
        if (!side.done && side.seconds>=need(duration)) {
          side.done = true
          report(track,side.at)
        }
      }
      side.audible = audible
    })
  }
}
