import { big, letters, put, type Read, type Tags } from './text.ts'

// A tag may hold pictures. Only when its bytes were escaped as a whole it has to be read at once.
const largest = 2*1024*1024
const names:Record<string,string> = {TBP:'TBPM',TKE:'TKEY',TXX:'TXXX'}
const wanted = ['TBPM','TKEY','TXXX']
const safe = (data:Uint8Array,at:number)=>data[at]*2097152+data[at+1]*16384+data[at+2]*128+data[at+3]
const plain = (data:Uint8Array)=>data.filter((byte,i)=>byte || data[i-1]!==255)

function words(data:Uint8Array) {
  const [kind] = data
  let form = ['latin1','utf-16le','utf-16be','utf-8'][kind]
  if (!form) return []
  // Every part of a pair may carry its own mark of the byte order.
  if (kind===1 && data[1]===254 && data[2]===255) form = 'utf-16be'
  return new TextDecoder(form).decode(data.subarray(1)).split('\0').map(part=>part.replace(/^[\uFEFF\uFFFE]/,''))
}

// Answers with the place after the tag, or with the same place when there is none.
export async function id3(read:Read,start:number,tags:Tags) {
  const head = await read(start,10)
  if (head.length<10 || letters(head,0,3)!=='ID3') return start
  const version = head[3], end = start+10+safe(head,6)
  const after = end+(head[5]&16 ? 10 : 0)
  if (version<2 || version>4) return after
  let source = read, at = start+10, stop = end
  if (head[5]&128 && version<4) {
    const all = plain(await read(at,Math.min(largest,end-at)))
    source = async(from,length)=>all.subarray(from,from+length)
    at = 0
    stop = all.length
  }
  if (head[5]&64 && version>2) {
    const extra = await source(at,4)
    at += version===4 ? safe(extra,0) : big(extra,0)+4
  }
  const top = version===2 ? 6 : 10
  while (at+top<stop) {
    const frame = await source(at,top)
    const id = letters(frame,0,version===2 ? 3 : 4)
    if (!/^[A-Z0-9]{3,4}$/.test(id)) break
    const size = version===2 ? big(frame,3,3) : version===4 ? safe(frame,4) : big(frame,4)
    const name = names[id]??id, flags = version===2 ? 0 : frame[9]
    // Compressed and encrypted texts are left out.
    if (wanted.includes(name) && size<65536 && !(flags&(version===4 ? 12 : 192))) {
      let data = await source(at+top,size)
      if (version===4 && flags&1) data = data.subarray(4)
      if (version===4 && flags&2) data = plain(data)
      const [first='',second=''] = words(data)
      if (name==='TXXX') put(tags,first,second)
      else put(tags,name,first)
    }
    at += top+size
  }
  return after
}
