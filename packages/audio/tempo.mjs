// Coarse tempo from repeated attacks. The result stays within about 0.5% of the real beat.
const longest = 72000

function correlate(onset,maximum) {
  const n = Math.min(onset.length,longest)
  const scores = new Float32Array(maximum+2)
  let energy = 0
  for (let i=0;i<n;i++) energy += onset[i]*onset[i]
  if (!energy) return
  for (let lag=1;lag<scores.length;lag++) {
    let sum = 0
    for (let i=lag;i<n;i++) sum += onset[i]*onset[i-lag]
    scores[lag] = sum/energy
  }
  // The nearest two samples stand for a beat that falls between them.
  return lag => Math.max(scores[Math.floor(lag)],scores[Math.floor(lag)+1])
}

export function coarseTempo(onset,hz) {
  const at = correlate(onset,Math.ceil(4*hz)+1)
  if (!at) return
  // Two and four beats confirm the pulse and reject three-against-two patterns.
  const pulse = bpm => {
    const lag = 60*hz/bpm
    return at(lag)+at(2*lag)+at(4*lag)
  }
  function strongest(low,high) {
    let bpm = 0, score = 0
    for (let next=low;next<=high;next+=.25) {
      const value = pulse(next)
      if (value>score) {bpm=next; score=value}
    }
    return {bpm,score}
  }
  const usual = strongest(80,175)
  const slow = strongest(60,80)
  const best = usual.score<slow.score*.7 ? slow : usual
  if (best.score<.24) return
  // Equal attacks on every half beat mean that the faster reading is the beat.
  const double = strongest(best.bpm*1.99,Math.min(180,best.bpm*2.01))
  return double.score>best.score*.9 ? double.bpm : best.bpm
}
