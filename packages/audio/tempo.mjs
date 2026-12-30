// Coarse tempo from repeated attacks. The result stays within about 0.5% of the real beat.
const longest = 72000
// How much better than a random tempo the answer must be. Music without drums stays near 1, because there every
// tempo fits equally badly. The least regular rhythms in the test music reach 1.3.
const clear = 1.2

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
  // The longest distance is eight beats at 80 BPM, with a small margin.
  const at = correlate(onset,Math.ceil(6.1*hz))
  if (!at) return
  // Two and four beats confirm the pulse and reject three-against-two patterns.
  const pulse = bpm => {
    const lag = 60*hz/bpm
    return at(lag)+at(2*lag)+at(4*lag)
  }
  const tried = []
  function strongest(low,high) {
    let bpm = 0, score = 0
    for (let next=low;next<=high;next+=.25) {
      const value = pulse(next)
      tried.push(value)
      if (value>score) {bpm=next; score=value}
    }
    return {bpm,score}
  }
  const usual = strongest(80,175)
  const slow = strongest(60,80)
  const best = usual.score<slow.score*.7 ? slow : usual
  const typical = tried.sort((a,b)=>a-b)[tried.length>>1]
  if (best.score<.24 || best.score<typical*clear) return
  // Accents on every third half beat sound like a slower pulse, for example 92 inside 138 BPM. Over eight
  // beats only the real tempo comes back to the same place in the bar.
  function phrase(bpm) {
    const lag = 8*60*hz/bpm
    let score = 0
    // The first reading may be half a percent away, which is several samples over eight beats.
    for (let next=lag*.992;next<=lag*1.008;next++) score = Math.max(score,at(next))
    return score
  }
  const faster = best.bpm*1.5<=175 ? strongest(best.bpm*1.49,best.bpm*1.51) : {bpm:0,score:0}
  if (best.bpm>=80 && faster.score>best.score*.7 && phrase(faster.bpm)>phrase(best.bpm)*1.2) return faster.bpm
  // Equal attacks on every half beat mean that the faster reading is the beat.
  const double = strongest(best.bpm*1.99,Math.min(180,best.bpm*2.01))
  return double.score>best.score*.9 ? double.bpm : best.bpm
}
