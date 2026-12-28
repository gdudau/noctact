const channels = 2
const depths = {pcm:[16,24,32],float:[32],extensible:[16,24,32]}
const tags = {pcm:1,float:3,extensible:0xfffe}
// The fixed end of the PCM identifier inside an extensible header.
const family = Buffer.from('000000001000800000aa00389b71','hex')

const valid = ({format,bits,rate}={})=>Object.hasOwn(depths,format) && depths[format].includes(bits) &&
  Number.isInteger(rate) && (rate===0 || rate>=8000 && rate<=192000)

function chunk(name,data) {
  const head = Buffer.alloc(8)
  head.write(name,0,'latin1')
  head.writeUInt32LE(data.length,4)
  return Buffer.concat([head,data])
}

// The header has the same length for every size, so it can be refreshed in place.
function header({format,bits,rate},size) {
  const frame = channels*bits/8
  const fmt = Buffer.alloc({pcm:16,float:18,extensible:40}[format])
  fmt.writeUInt16LE(tags[format],0)
  fmt.writeUInt16LE(channels,2)
  fmt.writeUInt32LE(rate,4)
  fmt.writeUInt32LE(rate*frame,8)
  fmt.writeUInt16LE(frame,12)
  fmt.writeUInt16LE(bits,14)
  if (format==='extensible') {
    fmt.writeUInt16LE(22,16)
    fmt.writeUInt16LE(bits,18)
    // Front left and front right.
    fmt.writeUInt32LE(3,20)
    fmt.writeUInt16LE(tags.pcm,24)
    family.copy(fmt,26)
  }
  const parts = [chunk('fmt ',fmt)]
  if (format==='float') {
    const count = Buffer.alloc(4)
    count.writeUInt32LE(size/frame)
    parts.push(chunk('fact',count))
  }
  const data = Buffer.alloc(8)
  data.write('data',0,'latin1')
  data.writeUInt32LE(size,4)
  const body = Buffer.concat([Buffer.from('WAVE','latin1'),...parts,data])
  const riff = Buffer.alloc(8)
  riff.write('RIFF',0,'latin1')
  riff.writeUInt32LE(body.length+size,4)
  return Buffer.concat([riff,body])
}

const view = data=>Buffer.from(data.buffer,data.byteOffset,data.byteLength)

// Turns samples between -1 and 1 into the bytes of the file. Only the float format keeps overshoots.
function encode({format,bits},samples) {
  if (format==='float') return view(samples)
  const top = 2**(bits-1)-1
  const whole = i=>Math.round(Math.max(-1,Math.min(1,samples[i]))*top)
  if (bits!==24) {
    const data = new (bits===16 ? Int16Array : Int32Array)(samples.length)
    for (let i=0;i<data.length;i++) data[i] = whole(i)
    return view(data)
  }
  const data = Buffer.allocUnsafe(samples.length*3)
  for (let i=0,at=0;i<samples.length;i++) {
    const value = whole(i)
    data[at++] = value
    data[at++] = value>>8
    data[at++] = value>>16
  }
  return data
}
module.exports = {valid,header,encode,channels}
