import { pace, wide } from './tones.mjs'

// Two independent clues about the first beat of a bar. Each gives four scores, one for each beat of the bar,
// near zero when it knows nothing. A beat is counted from the first one of the grid.
const beats = 4
const quarters = 4

const mean = values=>values.reduce((sum,value)=>sum+value,0)/(values.length||1)
const middle = values=>[...values].sort((a,b)=>a-b)[values.length>>1]

// Sums of the rows before each beat, so any stretch of beats is read at once.
function running(rows,size) {
  const sums = [new Float64Array(size)]
  for (const row of rows) sums.push(sums[sums.length-1].map((value,i)=>value+row[i]))
  return (from,to)=>sums[Math.min(rows.length,to)].map((value,i)=>value-sums[Math.max(0,from)][i])
}

/** Bass lines and chords change mostly on the first beat, also in a song that never gets louder or softer.
 * @param {ArrayLike<number>} tones @param {(n:number)=>number} time @param {number} period @param {number} count */
export function harmony(tones,time,period,count) {
  const half = wide/2, steps = tones.length/wide
  const scores = [0,0,0,0]
  const rows = Array.from({length:count},(_,n)=>{
    // The step in the middle of the beat: its frame hears almost only this beat.
    const at = Math.min(steps-1,Math.max(0,Math.round((time(n)+period/2)/pace)))*wide
    return Array.from({length:wide},(_,i)=>tones[at+i])
  })
  for (const start of [0,half]) {
    const sum = running(rows.map(row=>row.slice(start,start+half)),half)
    // One, two and four beats: some songs change chords twice in a bar, others once.
    for (const width of [1,2,4]) {
      const change = []
      for (let n=width;n<=count-width;n++) {
        const [a,b] = [sum(n-width,n),sum(n,n+width)]
        let both = 0, x = 0, y = 0
        for (let i=0;i<half;i++) {
          both += a[i]*b[i]
          x += a[i]*a[i]
          y += b[i]*b[i]
        }
        // Silence says nothing.
        if (x && y) change.push([n%beats,1-both/Math.sqrt(x*y)])
      }
      const all = change.map(([,value])=>value), usual = mean(all)
      const spread = Math.sqrt(mean(all.map(value=>(value-usual)**2)))
      if (!(spread>1e-6)) continue
      for (let beat=0;beat<beats;beat++) {
        const own = change.filter(([place])=>place===beat).map(([,value])=>value)
        scores[beat] += (mean(own)-usual)/spread*Math.sqrt(own.length/6)
      }
    }
  }
  return scores
}

/** A new section begins with a bar. The bands also show a bass or a hat that enters at the same loudness.
 * @param {ArrayLike<number>} peaks @param {ArrayLike<number>} bands @param {number} hz
 * @param {(n:number)=>number} time @param {number} period @param {number} count */
export function structure(peaks,bands,hz,time,period,count) {
  const size = quarters*3
  const rows = Array.from({length:count},(_,n)=>{
    const row = new Float64Array(size)
    for (let part=0;part<quarters;part++) {
      // The window opens a little early, so an attack never falls into the beat before it.
      const from = Math.max(0,Math.floor((time(n)+(part-.25)/quarters*period)*hz))
      const to = Math.min(peaks.length,Math.max(from+1,Math.floor(from+period*hz/quarters)))
      for (let i=from;i<to;i++) {
        const total = bands[i*3]+bands[i*3+1]+bands[i*3+2]
        if (total) for (let band=0;band<3;band++) row[part*3+band] += peaks[i]*bands[i*3+band]/total
      }
      for (let band=0;band<3;band++) row[part*3+band] = Math.sqrt(row[part*3+band]/Math.max(1,to-from))
    }
    return row
  })
  const sum = running(rows,size)
  const change = rows.map((_,n)=>{
    // Before a whole bar there is nothing to compare with.
    if (n<beats || n>count-beats) return 0
    const [a,b] = [sum(n-beats,n),sum(n,n+beats)]
    return Math.sqrt(mean(Array.from(a,(value,i)=>((b[i]-value)/beats)**2)))
  })
  // In a very even track the smallest noise would be a change, so it must also be heard next to the music.
  const level = Math.sqrt(mean(rows.map(row=>mean(row.map(value=>value*value)))))
  const usual = middle(change), least = Math.max(2*usual,.1*level)
  const votes = [0,0,0,0]
  let weight = 0
  for (let n=1;n<count;n++) {
    if (!(usual>0) || change[n]<least) continue
    if ([1,2,3,4].some(k=>change[n-k]>=change[n] || change[n+k]>change[n])) continue
    // One huge change is still one opinion, and a faint one hardly counts.
    const vote = Math.min(1,change[n]/(.3*level))**2
    votes[n%beats] += vote
    weight += vote*vote
  }
  if (!weight) return votes
  const fair = mean(votes)
  return votes.map(value=>(value-fair)/Math.sqrt(weight*3/16))
}
