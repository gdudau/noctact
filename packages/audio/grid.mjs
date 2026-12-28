// Fits one constant beat grid over the whole track. Small tempo errors turn into
// a steady phase drift between blocks, so the drift reveals the exact period.
const harmonics = [1,2,3,4]
const seconds = 8

function blockPhases(onset,hz,beat) {
  const size = Math.round(seconds*hz)
  const count = Math.ceil(onset.length/size)
  return harmonics.map(k=>{
    const blocks = new Float64Array(count*2)
    const step = 2*Math.PI*k*beat/hz
    for (let i=0;i<onset.length;i++) {
      if (!onset[i]) continue
      const block = 2*Math.floor(i/size)
      blocks[block] += onset[i]*Math.cos(step*i)
      blocks[block+1] -= onset[i]*Math.sin(step*i)
    }
    return blocks
  })
}

function refine(onset,hz,beat,range) {
  const phases = blockPhases(onset,hz,beat)
  const total = onset.length/hz
  const reach = beat*range
  const step = 1/(16*total)
  function strength(shift) {
    return phases.reduce((sum,blocks,index)=>{
      let re = 0, im = 0
      for (let b=0;b<blocks.length;b+=2) {
        const turn = -2*Math.PI*harmonics[index]*shift*(b/2+.5)*seconds
        const c = Math.cos(turn), s = Math.sin(turn)
        re += blocks[b]*c-blocks[b+1]*s
        im += blocks[b]*s+blocks[b+1]*c
      }
      return sum+Math.hypot(re,im)
    },0)
  }
  let best = 0, score = -1
  for (let shift=-reach;shift<=reach;shift+=step) {
    const value = strength(shift)
    if (value>score) {best=shift; score=value}
  }
  const before = strength(best-step), after = strength(best+step)
  const bend = before-2*score+after
  return beat+best+(bend<0 ? step*.5*(before-after)/bend : 0)
}

// Folds every attack onto one beat and returns the centre of the strongest one.
function firstBeat(onset,hz,beat) {
  const bins = new Float32Array(200)
  for (let i=0;i<onset.length;i++) {
    if (onset[i]) bins[Math.floor(i*beat/hz%1*bins.length)] += onset[i]
  }
  const wrap = i => (i+bins.length)%bins.length
  const width = Math.max(1,Math.round(bins.length*beat*.012))
  let peak = 0, score = -1
  for (let i=0;i<bins.length;i++) {
    let sum = 0
    for (let j=-width;j<=width;j++) sum += bins[wrap(i+j)]
    if (sum>score) {peak=i; score=sum}
  }
  let moment = 0
  for (let j=-width;j<=width;j++) moment += j*bins[wrap(peak+j)]
  // Envelope samples cover an interval, so the attack lies half a sample later on average.
  const position = (peak+.5+moment/score)/bins.length+.5*beat/hz
  return (position+1)%1/beat
}

export function fitGrid(onset,hz,bpm,range=.008) {
  const beat = refine(onset,hz,bpm/60,range)
  return {bpm:beat*60,offset:firstBeat(onset,hz,beat)}
}
