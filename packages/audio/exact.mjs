import { frames } from './mp3Frames.mjs'

// Chromium guesses where a second of an MP3 file is. After a jump it can be wrong by half a second when the
// bitrate varies, and by the silence of the encoder otherwise, so two tracks on the same beat are heard apart.
// In an MP4 file the place of every frame is written down. Only that list is made here: the sound stays
// in its file, unchanged, and is read from there.
const bytes = (...parts)=>{
  const list = parts.map(part=>typeof part==='string' ? Uint8Array.from(part,c=>c.charCodeAt(0)) : part)
  const result = new Uint8Array(list.reduce((sum,part)=>sum+part.length,0))
  let at = 0
  for (const part of list) {
    result.set(part,at)
    at += part.length
  }
  return result
}
const u32 = (...values)=>{
  const result = new Uint8Array(values.length*4), view = new DataView(result.buffer)
  values.forEach((value,i)=>view.setUint32(i*4,value))
  return result
}
const u16 = (...values)=>Uint8Array.from(values.flatMap(value=>[value>>8&255,value&255]))
const box = (name,...parts)=>{
  const body = bytes(...parts)
  return bytes(u32(body.length+8),name,body)
}
const matrix = u32(0x10000,0,0,0,0x10000,0,0,0,0x40000000)

function index({sizes,silence,rate,samples},offset) {
  const total = sizes.length*samples
  // Only whole frames can be left out at the beginning. For the usual silence that is one millisecond too many.
  const skip = Math.min(sizes.length-1,Math.round(silence/samples))*samples
  const length = total-skip
  const list = new Uint8Array(sizes.length*4), view = new DataView(list.buffer)
  sizes.forEach((size,i)=>view.setUint32(i*4,size))
  // 0x6B says that the sound is MP3.
  const sound = box('mp4a',u32(0),u16(0,1),u32(0,0),u16(2,16,0,0),u32(rate*65536),
    box('esds',u32(0),[3,21,0,1,0,4,13,0x6B,0x15,0,0,0],u32(0,0),[6,1,2]))
  const samplesTable = box('stbl',box('stsd',u32(0,1),sound),box('stts',u32(0,1,sizes.length,samples)),
    box('stsc',u32(0,1,1,sizes.length,1)),box('stsz',u32(0,0,sizes.length),list),box('stco',u32(0,1,offset)))
  const media = box('mdia',box('mdhd',u32(0,0,0,rate,total),u16(0x55C4,0)),
    box('hdlr',u32(0,0),'soun',u32(0,0,0),[0]),
    box('minf',box('smhd',u32(0,0)),box('dinf',box('dref',u32(0,1),box('url ',u32(1)))),samplesTable))
  return box('moov',
    box('mvhd',u32(0,0,0,rate,length,0x10000),u16(0x100,0),u32(0,0),matrix,u32(0,0,0,0,0,0,2)),
    box('trak',box('tkhd',u32(7,0,0,1,0,length,0,0),u16(0,0,0x100,0),matrix,u32(0,0)),
      box('edts',box('elst',u32(0,1,length,skip),u16(1,0))),media))
}

// What to put before the bytes from start to end. Nothing means that the file is played as it is.
export async function exact(read,size) {
  const found = await frames(read,size)
  if (!found) return
  const type = box('ftyp','isom',u32(512),'isommp41')
  const offset = type.length+index(found,0).length+8
  const {start,end} = found
  return {start,end,head:bytes(type,index(found,offset),u32(end-start+8),'mdat')}
}

// The same file with its list of frames, as a blob that still reads the sound from the disk.
export async function exactBlob(file) {
  const read = async (at,length)=>new Uint8Array(await file.slice(at,at+length).arrayBuffer())
  const found = await exact(read,file.size).catch(()=>undefined)
  return found && new Blob([found.head,file.slice(found.start,found.end)],{type:'audio/mp4'})
}

// On Android the player cannot jump inside a file that the application serves, so the file is read whole first.
async function fetched(address,signal) {
  const response = await fetch(address,{signal})
  if (!response.ok) throw Error(response.status)
  const file = await response.blob()
  // The type of a track from a server is not known before it was read.
  return (/mpeg|octet-stream/.test(file.type) && await exactBlob(file)) || file
}

// Gives the player an address for a chosen file. Only an MP3 file has to be read first, for a few milliseconds.
export function openFile(file,use) {
  let wanted = true
  const give = blob=>{if (wanted) use(URL.createObjectURL(blob))}
  if (typeof file==='string') {
    const job = new AbortController()
    // The player reports a missing file by itself.
    fetched(file,job.signal).then(give,()=>{if (wanted) use(file)})
    return ()=>{
      wanted = false
      job.abort()
    }
  }
  if (/\.mp3$/i.test(file.name??'')) void exactBlob(file).then(blob=>give(blob??file))
  else give(file)
  return ()=>{wanted = false}
}
