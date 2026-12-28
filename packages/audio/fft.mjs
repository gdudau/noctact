// Magnitudes of one real frame. The size is a power of two and the tables are made once.
export function spectrum(size) {
  const cos = new Float64Array(size/2), sin = new Float64Array(size/2)
  const window = new Float64Array(size), order = new Uint32Array(size)
  const re = new Float64Array(size), im = new Float64Array(size), result = new Float64Array(size/2)
  const bits = Math.log2(size)
  for (let i=0;i<size/2;i++) {
    cos[i] = Math.cos(2*Math.PI*i/size)
    sin[i] = -Math.sin(2*Math.PI*i/size)
  }
  for (let i=0;i<size;i++) {
    window[i] = .5-.5*Math.cos(2*Math.PI*i/size)
    for (let bit=0;bit<bits;bit++) if (i>>bit&1) order[i] |= 1<<bits-1-bit
  }
  return frame=>{
    for (let i=0;i<size;i++) {
      re[order[i]] = frame[i]*window[i]
      im[i] = 0
    }
    for (let half=1;half<size;half*=2) {
      const step = size/2/half
      for (let start=0;start<size;start+=half*2) {
        for (let k=0;k<half;k++) {
          const a = start+k, b = a+half
          const x = re[b]*cos[k*step]-im[b]*sin[k*step]
          const y = re[b]*sin[k*step]+im[b]*cos[k*step]
          re[b] = re[a]-x
          im[b] = im[a]-y
          re[a] += x
          im[a] += y
        }
      }
    }
    for (let i=0;i<size/2;i++) result[i] = Math.hypot(re[i],im[i])
    return result
  }
}
