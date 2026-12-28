// Turns the bytes of a pipe into 16-bit samples. A chunk may end in the middle of one.
function reader(use) {
  let rest = Buffer.alloc(0)
  return chunk=>{
    const data = rest.length ? Buffer.concat([rest,chunk]) : chunk
    const samples = new Int16Array(data.length>>1)
    for (let i=0;i<samples.length;i++) samples[i] = data.readInt16LE(i*2)
    rest = data.subarray(samples.length*2)
    use(samples)
  }
}
module.exports = {reader}
