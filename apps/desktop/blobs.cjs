// Finds data kept by other programs in the tags of an audio file, without reading the sound.
const largest = 32*1024*1024
const syncsafe = (data,at)=>(data[at]&127)<<21|(data[at+1]&127)<<14|(data[at+2]&127)<<7|data[at+3]&127
const resync = data=>{
  const clean = Buffer.alloc(data.length)
  let size = 0
  for (let i=0;i<data.length;i++) if (!(data[i]===0 && i && data[i-1]===255)) clean[size++] = data[i]
  return clean.subarray(0,size)
}
async function piece(file,at,size) {
  if (size<0 || size>largest) return Buffer.alloc(0)
  const data = Buffer.alloc(size)
  const {bytesRead} = await file.read(data,0,size,at)
  return data.subarray(0,bytesRead)
}
// A type, a file name and a description come before the content. ID3 puts the encoding of the text first.
function unwrap(data,found,names) {
  let at = 0
  const uint = ()=>{
    const end = data.indexOf(0,at)
    const text = end<0 ? '' : data.toString('latin1',at,end)
    at = end<0 ? data.length : end+1
    return text
  }
  if (uint()!=='application/octet-stream') return
  uint()
  const name = uint()
  if (names.includes(name)) found.set(name,data.subarray(at))
}

async function id3(file,start,found,names) {
  const head = await piece(file,start,10)
  if (head.toString('latin1',0,3)!=='ID3') return
  const version = head[3], flags = head[5]
  if (version!==3 && version!==4) return
  let data = await piece(file,start+10,syncsafe(head,6))
  if (version===3 && flags&128) data = resync(data)
  let at = flags&64 && data.length>4 ? version===4 ? syncsafe(data,0) : 4+data.readUInt32BE(0) : 0
  while (at+10<=data.length && data[at]) {
    const size = version===4 ? syncsafe(data,at+4) : data.readUInt32BE(at+4)
    const end = at+10+size
    if (end>data.length) return
    if (data.toString('latin1',at,at+4)==='GEOB') {
      let frame = data.subarray(at+10,end)
      if (version===4 && data[at+9]&1) frame = frame.subarray(4)
      if (version===4 && data[at+9]&2) frame = resync(frame)
      unwrap(frame.subarray(1),found,names)
    }
    at = end
  }
}
async function wave(file,found,names) {
  for (let at=12;;) {
    const head = await piece(file,at,8)
    const name = head.toString('latin1',0,4)
    // Zeros after the last chunk would otherwise be read eight bytes at a time.
    if (!/^[\x20-\x7e]{4}$/.test(name)) return
    if (/^id3 $/i.test(name)) return id3(file,at+8,found,names)
    const size = head.readUInt32LE(4)
    at += 8+size+size%2
  }
}
// "Serato Markers2" is kept as SERATO_MARKERS_V2 in FLAC and as markersv2 in MP4, both in base 64.
const encoded = (text,found,names)=>unwrap(Buffer.from(text.replace(/\s/g,''),'base64'),found,names)
async function flac(file,found,names) {
  for (let at=4,last=false;!last;) {
    const head = await piece(file,at,4)
    if (head.length<4) return
    last = !!(head[0]&128)
    const size = head.readUIntBE(1,3)
    if ((head[0]&127)===4) {
      const data = await piece(file,at+4,size)
      let from = 4+data.readUInt32LE(0)
      const count = data.readUInt32LE(from)
      from += 4
      for (let i=0;i<count && from+4<=data.length;i++) {
        const end = from+4+data.readUInt32LE(from)
        const line = data.toString('latin1',from+4,end)
        if (/^SERATO_/i.test(line)) encoded(line.slice(line.indexOf('=')+1),found,names)
        from = end
      }
    }
    at += 4+size
  }
}
function* atoms(data,at=0) {
  while (at+8<=data.length) {
    const size = data.readUInt32BE(at)
    if (size<8 || at+size>data.length) return
    yield [data.toString('latin1',at+4,at+8),data.subarray(at+8,at+size)]
    at += size
  }
}
const child = (data,name,at)=>[...atoms(data,at)].find(([kind])=>kind===name)?.[1]
async function mp4(file,found,names) {
  const {size:end} = await file.stat()
  for (let at=0;at+8<=end;) {
    const head = await piece(file,at,16)
    const short = head.readUInt32BE(0)
    const size = short===1 ? Number(head.readBigUInt64BE(8)) : short||end-at
    if (size<8) return
    if (head.toString('latin1',4,8)==='moov') {
      const moov = await piece(file,at+8,size-8)
      const meta = child(child(moov,'udta')??Buffer.alloc(0),'meta')
      const list = meta && child(meta,'ilst',4)
      for (const [kind,item] of list ? atoms(list) : []) {
        if (kind!=='----' || child(item,'mean')?.toString('latin1',4)!=='com.serato.dj') continue
        encoded(child(item,'data')?.toString('latin1',8)??'',found,names)
      }
      return
    }
    at += size
  }
}

async function blobs(file,names) {
  const found = new Map()
  const head = (await piece(file,0,12)).toString('latin1')
  if (head.startsWith('ID3')) await id3(file,0,found,names)
  else if (head.startsWith('RIFF')) await wave(file,found,names)
  else if (head.startsWith('fLaC')) await flac(file,found,names)
  else if (head.slice(4,8)==='ftyp') await mp4(file,found,names)
  return found
}
module.exports = {blobs}
