// Integrated loudness after ITU-R BS.1770, for files decoded in the renderer.
// The desktop application uses the same measure from FFmpeg.
export const target = -12
export const reach = 12
// Volume, crossfader and Master keep more than 4 dB below the limiter.
const ceiling = 3
const absolute = -70

function weighting(rate) {
  function section(frequency,q,shape) {
    const k = Math.tan(Math.PI*frequency/rate)
    const scale = 1+k/q+k*k
    return {...shape(k,q,scale),a1:2*(k*k-1)/scale,a2:(1-k/q+k*k)/scale}
  }
  const high = 10**(3.999843853973347/20)
  const band = high**.4996667741545416
  return [
    section(1681.974450955533,.7071752369554196,(k,q,scale)=>({
      b0:(high+band*k/q+k*k)/scale,b1:2*(k*k-high)/scale,b2:(high-band*k/q+k*k)/scale
    })),
    section(38.13547087602444,.5003270373238773,()=>({b0:1,b1:-2,b2:1}))
  ]
}

// Energy of each 100 ms step. The gate works on windows of four steps.
function steps(channels,rate) {
  const size = Math.round(rate/10)
  const energy = new Float64Array(Math.floor(channels[0].length/size))
  const [shelf,pass] = weighting(rate)
  for (const data of channels) {
    let x1=0, x2=0, y1=0, y2=0, z1=0, z2=0
    for (let i=0;i<energy.length*size;i++) {
      const x = data[i]
      const y = shelf.b0*x+shelf.b1*x1+shelf.b2*x2-shelf.a1*y1-shelf.a2*y2
      const z = pass.b0*y+pass.b1*y1+pass.b2*y2-pass.a1*z1-pass.a2*z2
      x2=x1; x1=x; y2=y1; y1=y; z2=z1; z1=z
      energy[Math.floor(i/size)] += z*z/size
    }
  }
  return energy
}

const decibels = power=>-.691+10*Math.log10(power)
const mean = list=>list.reduce((sum,value)=>sum+value,0)/list.length

/** @param {Float32Array[]} channels @param {number} rate */
export function measure(channels,rate) {
  const energy = steps(channels,rate)
  const blocks = []
  for (let i=3;i<energy.length;i++) blocks.push((energy[i]+energy[i-1]+energy[i-2]+energy[i-3])/4)
  const audible = blocks.filter(power=>decibels(power)>absolute)
  if (!audible.length) return
  const gate = decibels(mean(audible))-10
  let top = 0
  for (const data of channels) for (const value of data) top = Math.max(top,Math.abs(value))
  return {loudness:decibels(mean(audible.filter(power=>decibels(power)>gate))),peak:20*Math.log10(top)}
}

// A boost stops where the peaks would only feed the limiter.
export function autoGain(level) {
  if (!level || !Number.isFinite(level.loudness) || !Number.isFinite(level.peak)) return 0
  const gain = Math.min(target-level.loudness,Math.max(0,ceiling-level.peak))
  return Math.round(10*Math.max(-reach,Math.min(reach,gain)))/10
}
