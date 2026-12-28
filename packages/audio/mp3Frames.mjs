// Lists the frames of an MP3 file from their headers, without decoding the sound.
const step = 1<<20
// Without a frame in so many bytes the file is something else, or damaged.
const patience = 1<<16
const versions = [2.5,0,2,1]
const rates = {1:[44100,48000,32000],2:[22050,24000,16000],2.5:[11025,12000,8000]}
const first = [0,32,40,48,56,64,80,96,112,128,160,192,224,256,320]
const second = [0,8,16,24,32,40,48,56,64,80,96,112,128,144,160]

// The four bytes at the beginning of a frame, or nothing when they are something else.
export function header(data,at) {
  if (data[at]!==255 || (data[at+1]&224)!==224) return
  const version = versions[data[at+1]>>3&3], layer = data[at+1]>>1&3
  const bitrate = (version===1 ? first : second)[data[at+2]>>4], rate = rates[version]?.[data[at+2]>>2&3]
  // Files without a stated bitrate are very rare, and the player opens them as they are.
  if (layer!==1 || !bitrate || !rate) return
  const samples = version===1 ? 1152 : 576
  return {rate,samples,version,mono:data[at+3]>>6===3,
    size:Math.floor(samples/8*bitrate*1000/rate)+(data[at+2]>>1&1)}
}

// Reads forward through the file, one large piece at a time.
function window(read,size) {
  let from = 0, data = new Uint8Array(0)
  return async (at,length)=>{
    if (at<from || Math.min(size,at+length)>from+data.length) {
      from = at
      data = await read(at,Math.min(size-at,Math.max(step,length)))
    }
    return data.subarray(at-from)
  }
}
const text = (data,at,length)=>String.fromCharCode(...data.subarray(at,at+length))

// The first frame can hold a table instead of sound. LAME also writes there how much silence it added.
function table(data,frame) {
  const at = 4+(frame.version===1 ? frame.mono ? 17 : 32 : frame.mono ? 9 : 17)
  if (text(data,36,4)==='VBRI') return {silence:0}
  if (!['Xing','Info'].includes(text(data,at,4))) return
  const flags = data[at+7]
  const tag = at+8+(flags&1 ? 4 : 0)+(flags&2 ? 4 : 0)+(flags&4 ? 100 : 0)+(flags&8 ? 4 : 0)
  if (!['LAME','Lavf','Lavc'].includes(text(data,tag,4))) return {silence:0}
  // The decoder itself adds 529 samples to what the encoder has written.
  return {silence:(data[tag+21]<<4|data[tag+22]>>4)+529}
}

// Answers with the place of the sound, the size of every frame and the samples of silence before the music.
export async function frames(read,size) {
  const load = window(read,size)
  let at = 0
  for (let head = await load(0,10);text(head,0,3)==='ID3';head = await load(at,10))
    at += 10+((head[6]&127)<<21|(head[7]&127)<<14|(head[8]&127)<<7|head[9]&127)+(head[5]&16 ? 10 : 0)
  const same = (one,two)=>one && two && one.rate===two.rate && one.samples===two.samples
  let kind, silence = 0
  const starts = []
  let end = at, lost = 0
  while (at+4<=size) {
    const data = await load(at,4096), frame = header(data,0)
    const next = frame && at+frame.size+4<=size ? header(await load(at,frame.size+4),frame.size) : undefined
    // A frame counts when the next one follows it. The last one has nothing after it.
    if (!frame || kind && !same(kind,frame) || !kind && !same(frame,next)) {
      if (++lost>patience) break
      at++
      continue
    }
    if (at+frame.size>size) break
    lost = 0
    const info = kind ? undefined : table(await load(at,frame.size),frame)
    kind ??= frame
    if (info) silence = info.silence
    else starts.push(at)
    at += frame.size
    end = at
  }
  if (starts.length<2) return
  // Anything between two frames stays with the first of them.
  const sizes = Uint32Array.from(starts,(start,i)=>(starts[i+1]??end)-start)
  return {start:starts[0],end,sizes,silence,rate:kind.rate,samples:kind.samples}
}
