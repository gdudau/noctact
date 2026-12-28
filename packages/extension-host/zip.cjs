const { readFile,stat } = require('node:fs/promises')
const { crc32,inflateRawSync } = require('node:zlib')
const { tr } = require('../language/translate.mjs')

// A package has two or three short files. Pictures or notes next to them may make the archive larger.
const largest = 8*2**20, most = 1000
const damaged = ()=>Error(tr('Arhiva ZIP este deteriorată sau nu poate fi citită. Cere-o din nou sau dezarhiveaz-o și instalează directorul.'))

// The list of files is at the end of the archive, before an optional comment.
function entries(data) {
  let end = data.length-22
  while (end>=0 && end>data.length-65558 && data.readUInt32LE(end)!==0x06054b50) end--
  if (end<0 || data.readUInt32LE(end)!==0x06054b50) throw damaged()
  const count = data.readUInt16LE(end+10)
  let at = data.readUInt32LE(end+16)
  if (count>most) throw damaged()
  return Array.from({length:count},()=>{
    if (data.readUInt32LE(at)!==0x02014b50) throw damaged()
    const [name,extra,comment] = [28,30,32].map(field=>data.readUInt16LE(at+field))
    const entry = {locked:!!(data.readUInt16LE(at+8)&1),method:data.readUInt16LE(at+10),crc:data.readUInt32LE(at+16),
      packed:data.readUInt32LE(at+20),size:data.readUInt32LE(at+24),start:data.readUInt32LE(at+42),
      name:data.toString('utf8',at+46,at+46+name).replaceAll('\\','/')}
    at += 46+name+extra+comment
    return entry
  })
}
function unpack(data,entry,limit) {
  if (entry.locked) throw Error(tr('Arhiva ZIP are parolă. Dezarhiveaz-o, apoi instalează directorul.'))
  if (entry.size>limit) throw Error(tr('Fișier prea mare.'))
  if (data.readUInt32LE(entry.start)!==0x04034b50) throw damaged()
  const from = entry.start+30+data.readUInt16LE(entry.start+26)+data.readUInt16LE(entry.start+28)
  const part = data.subarray(from,from+entry.packed)
  if (![0,8].includes(entry.method)) throw damaged()
  // The size in the list may be wrong on purpose, so the limit also applies while unpacking.
  const text = entry.method ? inflateRawSync(part,{maxOutputLength:limit}) : part
  if (text.length!==entry.size || crc32(text)!==entry.crc) throw damaged()
  return text.toString('utf8')
}
// Nothing is written to the disk: only the files of the package are unpacked, in memory.
async function openZip(path) {
  if ((await stat(path)).size>largest) throw Error(tr('Fișier prea mare.'))
  const data = await readFile(path)
  const guard = task=>{
    try {return task()}
    catch (error) {throw error instanceof RangeError || error.code ? damaged() : error}
  }
  const list = guard(()=>entries(data))
  const found = list.filter(({name})=>/(^|\/)manifest\.json$/.test(name) && !name.startsWith('__MACOSX/'))
  const chosen = found.find(({name})=>name==='manifest.json') ?? (found.length===1 ? found[0] : undefined)
  if (!chosen) throw Error(tr('Arhiva nu conține un singur pachet NOCTACT, cu manifest.json. Verifică dacă ai ales fișierul potrivit.'))
  const place = chosen.name.slice(0,-'manifest.json'.length)
  return (name,limit)=>{
    const entry = list.find(item=>item.name===place+name)
    return entry && guard(()=>unpack(data,entry,limit))
  }
}
module.exports = {openZip}
