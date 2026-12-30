// A loud bass line, clap or hat between the beats can win the search for the first beat. The grid is then
// half a beat late, and SYNC would put the kick of one track between the kicks of the other.
const parts = 16
// Bass rises slowly, so its attack is looked for in the first third of a beat.
const reach = 5
// Broken beats also have kicks between the beats. Only a clear majority moves the grid.
const majority = 6

/** Bands hold three bytes for each peak: bass, middle and treble.
 * @param {ArrayLike<number>} peaks @param {ArrayLike<number>} bands @param {number} hz
 * @param {{bpm:number,offset:number}} beat */
export function onKick(peaks,bands,hz,beat) {
  // Only the moments ruled by the bass count: 255 marks the strongest band.
  const bass = i=>bands[i*3]===255 ? peaks[i] : 0
  const folded = new Float64Array(parts)
  for (let i=2;i<peaks.length;i++) {
    const rise = bass(i)-Math.max(bass(i-1),bass(i-2))-2
    if (rise<=0) continue
    const phase = ((i+.5)/hz-beat.offset)*beat.bpm/60
    folded[Math.floor((phase-Math.floor(phase))*parts+.5)%parts] += rise
  }
  const weight = from=>folded.subarray(from,from+reach).reduce((sum,value)=>sum+value,0)
  const between = weight(parts/2)
  if (!between || between<majority*weight(0)) return beat
  const period = 60/beat.bpm
  return {...beat,offset:(beat.offset+period/2)%period}
}
