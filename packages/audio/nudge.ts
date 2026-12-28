import { turn } from './hand.ts'

// A jog wheel moves the phase while the track plays and the position while it is paused.
// Both are seconds for one full turn.
const shift = .25
const bend = .06
const reach = .08

type Media = Pick<HTMLMediaElement,'paused'|'currentTime'|'duration'|'playbackRate'|'defaultPlaybackRate'>

export function createNudge(media:Media,now=()=>performance.now()) {
  let left = 0
  let since = 0
  let timer:ReturnType<typeof setTimeout>|undefined
  function finish() {
    clearTimeout(timer)
    timer = undefined
    left = 0
    media.playbackRate = media.defaultPlaybackRate
  }
  return (turns:number)=>{
    if (media.paused) {
      if (timer) finish()
      if (!(media.duration>0)) return
      media.currentTime = Math.max(0,Math.min(media.duration,media.currentTime+turns*turn))
      return
    }
    const rate = media.defaultPlaybackRate
    // Part of the previous shift has already been played.
    if (timer) left -= Math.sign(left)*Math.min(Math.abs(left),(now()-since)/1000*rate*bend)
    left = Math.max(-reach,Math.min(reach,left+turns*shift))
    since = now()
    clearTimeout(timer)
    if (Math.abs(left)<1e-6) return finish()
    media.playbackRate = rate*(1+Math.sign(left)*bend)
    timer = setTimeout(finish,Math.abs(left)/(rate*bend)*1000)
  }
}
