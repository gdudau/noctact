import { big, letters, little, put, type Read, type Tags } from './text.ts'

const largest = 2*1024*1024
const text = new TextDecoder()

// The same list of NAME=value is used by FLAC, Vorbis and Opus.
function comments(data:Uint8Array,tags:Tags) {
  let at = 4+little(data,0)
  const count = little(data,at)
  at += 4
  for (let i=0;i<count && at+4<=data.length;i++) {
    const length = little(data,at)
    // A picture can be a long line here.
    if (length<65536) {
      const line = text.decode(data.subarray(at+4,at+4+length)), cut = line.indexOf('=')
      if (cut>0) put(tags,line.slice(0,cut),line.slice(cut+1))
    }
    at += 4+length
  }
}
export async function flac(read:Read,start:number,tags:Tags) {
  for (let at=start+4;;) {
    const head = await read(at,4)
    if (head.length<4) return
    const size = big(head,1,3)
    if ((head[0]&127)===4) return comments(await read(at+4,Math.min(size,largest)),tags)
    if (head[0]&128) return
    at += 4+size
  }
}
// The comments are the second packet. It may lie on several pages.
export async function ogg(read:Read,tags:Tags) {
  const parts:Uint8Array[] = []
  let packet = 0, total = 0
  for (let at=0;total<largest;) {
    const head = await read(at,27)
    if (head.length<27 || letters(head,0,4)!=='OggS') break
    const sizes = await read(at+27,head[26])
    let from = at+27+sizes.length
    for (const size of sizes) {
      if (packet===1) {
        parts.push(Uint8Array.from(await read(from,size)))
        total += size
      }
      from += size
      if (size<255) packet++
    }
    if (packet>1) break
    at = from
  }
  const data = new Uint8Array(total)
  let at = 0
  for (const part of parts) {
    data.set(part,at)
    at += part.length
  }
  const skip = letters(data,0,8)==='OpusTags' ? 8 : letters(data,1,6)==='vorbis' ? 7 : 0
  if (skip) comments(data.subarray(skip),tags)
}
