const period = beat=>beat?.bpm>0 ? 60/beat.bpm : 0

// The nearest beat inside the track. Without a known tempo the time stays as it is.
export function onBeat(time,beat,duration) {
  const step = period(beat)
  if (!step || !Number.isFinite(time)) return time
  let place = beat.offset+Math.round((time-beat.offset)/step)*step
  if (place<-1e-9) place += step
  if (place>=duration) place -= step
  return place<-1e-9 ? time : Math.max(0,place)
}

// The position closest to the target that keeps the place inside the beat, so the rhythm goes on without a step.
export function inPhase(target,now,beat,duration) {
  const step = period(beat)
  if (!step || !Number.isFinite(now)) return target
  const phase = (now-target)/step
  let place = target+(phase-Math.round(phase))*step
  if (place<0) place += step
  if (place>=duration) place -= step
  return place<0 ? target : place
}

// IN and OUT on the beat give a loop of whole beats. A quick OUT still gives one beat.
export function wholeLoop(start,end,beat,duration) {
  const step = period(beat)
  if (!step || !(end-start>=.12)) return
  const from = onBeat(start,beat,duration)
  const count = Math.max(1,Math.round((onBeat(end,beat,duration)-from)/step))
  const to = from+count*step
  return to<=duration ? {start:from,end:to,beats:count} : undefined
}
