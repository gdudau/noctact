const channels = 2
const depths = {pcm:[16,24,32],float:[32],extensible:[16,24,32]}
const tags = {pcm:1,float:3,extensible:0xfffe}
// The fixed end of the PCM identifier inside an extensible header.
const family = [0,0,0,0,0x10,0,0x80,0,0,0xaa,0,0x38,0x9b,0x71]

const valid = ({format,bits,rate}={})=>Object.hasOwn(depths,format) && depths[format].includes(bits) &&
  Number.isInteger(rate) && (rate===0 || rate>=8000 && rate<=192000)

// The bytes of the header, in order. The same code runs on a computer and on a tablet, so it uses no Buffer.
const text = name=>Array.from(name,c=>c.charCodeAt(0))
const two = value=>[value&255,value>>8&255]
const four = value=>[value&255,value>>>8&255,value>>>16&255,value>>>24&255]
const chunk = (name,data)=>[...text(name),...four(data.length),...data]

// The header has the same length for every size, so it can be refreshed in place.
function header({format,bits,rate},size) {
  const frame = channels*bits/8
  const fmt = [...two(tags[format]),...two(channels),...four(rate),...four(rate*frame),...two(frame),...two(bits)]
  if (format==='float') fmt.push(...two(0))
  // The channels are front left and front right.
  if (format==='extensible') fmt.push(...two(22),...two(bits),...four(3),...two(tags.pcm),...family)
  const body = [...text('WAVE'),...chunk('fmt ',fmt),
    ...(format==='float' ? chunk('fact',four(size/frame)) : []),...text('data'),...four(size)]
  return Uint8Array.from([...text('RIFF'),...four(body.length+size),...body])
}

const view = data=>new Uint8Array(data.buffer,data.byteOffset,data.byteLength)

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
  const data = new Uint8Array(samples.length*3)
  for (let i=0,at=0;i<samples.length;i++) {
    const value = whole(i)
    data[at++] = value
    data[at++] = value>>8
    data[at++] = value>>16
  }
  return data
}
module.exports = {valid,header,encode,channels}
