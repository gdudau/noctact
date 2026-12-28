export function manualLoop(start,end,duration) {
  if (![start,end,duration].every(Number.isFinite) || start<0 || end>duration || end-start<.12) return
  return {start,end,beats:0}
}

// Media time already includes playbackRate. The beat period uses the original BPM.
export function beatLoop(time,duration,beat,beats) {
  if (!beat || !(beat.bpm>0) || !Number.isFinite(time)) return
  const period = 60/beat.bpm
  const length = beats*period
  if (length>duration || length<.12) return
  const last = Math.floor((duration-length-beat.offset)/period)
  const current = Math.floor((time-beat.offset)/period+1e-8)
  const start = Math.max(0,beat.offset+Math.min(last,current)*period)
  return {start,end:Math.min(duration,start+length),beats}
}

export function wrapTime(time,range) {
  if (time<range.end) return time
  return range.start+(time-range.end)%(range.end-range.start)
}

// Wrapped tells how much the track was taken back, so slip knows where it would have been.
export function watchLoop(media,range,leave,wrapped=_=>{}) {
  function check() {
    if (media.paused || media.seeking || media.currentTime<range.end) return
    const now = media.currentTime
    const next = wrapTime(now,range)
    wrapped(now-next)
    media.currentTime = next
  }
  function seek() {
    if (media.currentTime<range.start-.002 || media.currentTime>=range.end) leave()
  }
  function restart() {
    wrapped(media.currentTime-range.start)
    media.currentTime = range.start
    media.play().catch(leave)
  }
  const timer = setInterval(check,10)
  media.addEventListener('seeking',seek)
  media.addEventListener('ended',restart)
  return () => {
    clearInterval(timer)
    media.removeEventListener('seeking',seek)
    media.removeEventListener('ended',restart)
  }
}

// Moves by whole beats. Near the ends it goes as far as whole beats allow.
export function beatJump(time,duration,beat,beats) {
  if (!beat || !(beat.bpm>0) || !Number.isFinite(time) || !(duration>0)) return
  const period = 60/beat.bpm
  const room = Math.floor((beats<0 ? time : duration-time-.05)/period+1e-6)
  const count = Math.sign(beats)*Math.min(Math.abs(beats),Math.max(0,room))
  return count ? Math.max(0,time+count*period) : undefined
}

// The piece repeated by a roll, in real seconds, and how long until it ends on the grid.
export function rollPart(time,beat,beats,rate) {
  const period = beats*60/beat.bpm
  const phase = (time-beat.offset)/period
  return {length:period/rate,wait:(Math.ceil(phase-1e-6)-phase)*period/rate}
}
