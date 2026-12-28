// Changes the sample rate of a stereo stream, block by block, with a windowed sinc filter.
// The filter is computed once for every position between two input samples.
const reach = 40
const shape = 10

const divisor = (a,b)=>b ? divisor(b,a%b) : a
function bessel(x) {
  let sum = 1, term = 1
  for (let k=1;term>1e-12*sum;k++) {
    term *= (x/(2*k))**2
    sum += term
  }
  return sum
}

function filters(up,cutoff,half) {
  const width = 2*half
  const table = new Float64Array(up*width)
  for (let phase=0;phase<up;phase++) {
    let sum = 0
    for (let k=0;k<width;k++) {
      const t = k-half+1-phase/up
      const x = Math.PI*cutoff*t
      const edge = Math.max(0,1-(t/half)**2)
      sum += table[phase*width+k] = (x ? Math.sin(x)/x : 1)*bessel(shape*Math.sqrt(edge))
    }
    // Every position passes a constant signal unchanged.
    for (let k=0;k<width;k++) table[phase*width+k] /= sum
  }
  return table
}

function resampler(from,to) {
  const common = divisor(from,to)
  const up = to/common, down = from/common
  const half = Math.ceil(reach*Math.max(1,from/to)), width = 2*half
  const table = filters(up,Math.min(1,to/from),half)
  // Silence before the start puts the first output exactly on the first input.
  let kept = new Float32Array(2*(half-1))
  let phase = 0, received = 0, given = 0

  function run(block,most=Infinity) {
    const input = new Float32Array(kept.length+block.length)
    input.set(kept)
    input.set(block,kept.length)
    const frames = input.length/2
    const output = new Float32Array(2*Math.max(0,Math.ceil((frames-width+1)*up/down)+1))
    let start = 0, count = 0
    while (start+width<=frames && count<most) {
      let left = 0, right = 0
      for (let k=0,row=phase*width,at=2*start;k<width;k++,at+=2) {
        const weight = table[row+k]
        left += weight*input[at]
        right += weight*input[at+1]
      }
      output[2*count] = left
      output[2*count+1] = right
      count++
      phase += down
      start += Math.floor(phase/up)
      phase %= up
    }
    // A large step may pass the end of this block. The rest is skipped in the next one.
    kept = input.slice(2*Math.min(start,frames))
    given += count
    return output.subarray(0,2*count)
  }
  return {
    push(block) {
      received += block.length/2
      return run(block)
    },
    // The last samples need silence after them. The length stays that of the input.
    end:()=>run(new Float32Array(2*(half+1)),Math.max(0,Math.ceil(received*up/down)-given))
  }
}
module.exports = {resampler}
