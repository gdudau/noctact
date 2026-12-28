// A seek starts late by a few milliseconds. A brief speed change removes the
// remaining offset without a second jump. defaultPlaybackRate holds the chosen tempo.
const wait = 250
const nudge = .05
// Near its natural speed Chromium stops stretching the sound, and a correction that passes there is lost.
const dead = .012
export function pushed(rate,error) {
  const speed = rate*(1+Math.sign(error)*nudge)
  return Math.abs(rate-1)>dead && Math.abs(speed-1)<dead ? rate*(1+Math.sign(error)*nudge*.6) : speed
}
const events = ['seeking','pause','emptied']

// Plays slightly faster or slower until the given seconds are recovered.
export function push(media,error) {
  const rate = media.defaultPlaybackRate
  const speed = media.playbackRate = pushed(rate,error)
  function finish() {
    clearTimeout(timer)
    for (const name of events) media.removeEventListener(name,finish)
    media.playbackRate = media.defaultPlaybackRate
  }
  for (const name of events) media.addEventListener(name,finish)
  const timer = setTimeout(finish,Math.round(1000*Math.abs(error/(speed-rate))))
  return finish
}

export function settle(media,measure) {
  let undo
  const timer = setTimeout(()=>{
    const error = measure()
    if (Math.abs(error)<.003 || Math.abs(error)>.15) return
    // With key lock at natural speed, a speed change starts the stretching, which moves the sound by more
    // than what is left to recover. There a small offset stays and a larger one takes a second jump.
    if (media.preservesPitch && Math.abs(media.defaultPlaybackRate-1)<=dead) {
      if (Math.abs(error)>dead) media.currentTime += error
    } else undo = push(media,error)
  },wait)
  return ()=>{
    clearTimeout(timer)
    if (undo) undo()
    else media.playbackRate = media.defaultPlaybackRate
  }
}
