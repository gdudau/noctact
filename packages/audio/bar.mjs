// Finds the first beat of the bar. Loudness alone does not tell the four beats apart, but a new
// section (the end of an intro, a break, a drop) almost always begins with a bar. Every clear change
// votes for its beat. Without agreement there is no answer, because a wrong bar sounds worse than none.
export const beats = 4
const parts = 8

export const wrap = (value,period)=>((value%period)+period)%period

// The shape of each beat: the level of its eight parts, softened like the ear does.
function shapes(peaks,hz,beat,first,count) {
  const period = 60/beat.bpm
  const result = new Float64Array(count*parts)
  for (let i=0;i<result.length;i++) {
    // The window opens a little early, so an attack never falls into the beat before it.
    const from = (beat.offset+(first+(i-.5)/parts)*period)*hz
    const start = Math.max(0,Math.floor(from)), end = Math.min(peaks.length,Math.max(start+1,Math.floor(from+period*hz/parts)))
    let sum = 0
    for (let j=start;j<end;j++) sum += peaks[j]
    result[i] = end>start ? Math.sqrt(sum/(end-start)) : 0
  }
  return result
}

// Compares the bar after each beat with the bar before it. A pattern that repeats cancels out.
function changes(shape,count) {
  const result = new Float64Array(count)
  for (let n=0;n<=count-beats;n++) {
    let total = 0
    for (let part=0;part<parts;part++) {
      let gap = 0
      for (let k=0;k<beats;k++) gap += shape[(n+k)*parts+part]-(shape[(n-1-k)*parts+part]??0)
      total += (gap/beats)**2
    }
    result[n] = Math.sqrt(total/parts)
  }
  return result
}

export function detectBar(peaks,seconds,beat) {
  const period = 60/beat.bpm
  // A first beat right at the start of the file can land at the end of the previous period.
  const first = beat.offset>.85*period ? -1 : 0
  const count = Math.floor((seconds-beat.offset)/period)-first
  if (!(count>=32)) return
  const shape = shapes(peaks,peaks.length/seconds,beat,first,count)
  const change = changes(shape,count)
  const level = Math.sqrt(shape.reduce((sum,value)=>sum+value*value,0)/shape.length)
  const usual = [...change].sort((a,b)=>a-b)[Math.floor(count/2)]
  const least = Math.max(.1*level,3*usual)
  const votes = [0,0,0,0]
  for (let n=0;n<count;n++) {
    if (change[n]<=least) continue
    if ([1,2,3].some(k=>change[n-k]>=change[n] || change[n+k]>change[n])) continue
    votes[wrap(n+first,beats)] += Math.min(1,change[n]/(.3*level))
  }
  const total = votes.reduce((sum,value)=>sum+value,0)
  const best = Math.max(...votes)
  // One change is not enough, however strong it is.
  if (best<1.3 || best<.6*total) return
  return wrap(beat.offset+votes.indexOf(best)*period,beats*period)
}
