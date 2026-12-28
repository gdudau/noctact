const {createWriteStream,mkdirSync,openAsBlob,rmSync} = require('node:fs')
const {rm} = require('node:fs/promises')
const {join} = require('node:path')
const {Readable} = require('node:stream')
const {pipeline} = require('node:stream/promises')
const {exactBlob} = require('../audio/exact.mjs')

// About 27 minutes at the highest bitrate. A longer recording would keep the deck waiting too much.
const largest = 64*1024*1024
const kept = 12
const mp3 = /^audio\/(?:x-)?(?:mpeg|mp3)\b/i
let count = 0

// The exact place of a second in an MP3 file is known only after the whole file was read. The tracks of one
// account wait on the disk, so they are read from the server once, also for the analysis.
function createCopies(folder,ask) {
  mkdirSync(folder,{recursive:true})
  const copies = new Map()
  // Everything else goes straight from the server to the player.
  const direct = new Set()

  function drop(id) {
    const copy = copies.get(id)
    if (!copy) return
    copies.delete(id)
    copy.job.abort()
    // Windows keeps a file that is still read. The next start removes it.
    void rm(copy.path,{force:true}).catch(()=>{})
  }
  async function fetch(id,path,signal) {
    const response = await ask(id,signal)
    const {status,headers,body} = response
    const size = Number(headers.get('content-length'))
    if (status!==200 || !mp3.test(headers.get('content-type')??'') || !(size>0 && size<=largest)) {
      await body?.cancel()
      // An error is not remembered: the player receives it from its own request.
      if (status===200) direct.add(id)
      return
    }
    try {await pipeline(Readable.fromWeb(body),createWriteStream(path),{signal})}
    catch (error) {
      // Without room on the disk the track is still heard.
      if (error.syscall) return void direct.add(id)
      throw error
    }
    const original = await openAsBlob(path)
    if (original.size!==size) throw Error('size')
    const exact = await exactBlob(original)
    return {original,blob:exact??original,type:exact ? 'mp4' : 'mpeg'}
  }
  function begin(id) {
    const job = new AbortController(), path = join(folder,++count+'.mp3')
    const copy = {job,path,waiting:0,ready:fetch(id,path,job.signal)}
    copy.ready.then(found=>{
      copy.done = found
      if (!found && copies.get(id)===copy) drop(id)
    },()=>{if (copies.get(id)===copy) drop(id)})
    return copy
  }
  // Nothing means that the track is played directly from the server.
  async function open(id,signal=new AbortController().signal) {
    if (direct.has(id)) return
    const copy = copies.get(id)??begin(id)
    // The ones used last stay.
    copies.delete(id)
    copies.set(id,copy)
    if (copies.size>kept) drop(copies.keys().next().value)
    if (copy.done) return copy.done
    copy.waiting++
    let leave
    try {
      return await Promise.race([copy.ready,new Promise((_,no)=>{
        leave = ()=>no(signal.reason)
        if (signal.aborted) leave()
        else signal.addEventListener('abort',leave,{once:true})
      })])
    } finally {
      signal.removeEventListener('abort',leave)
      // A track taken off the deck is not downloaded to the end.
      if (!--copy.waiting && !copy.done && copies.get(id)===copy) drop(id)
    }
  }
  return {open,
    clear() {
      for (const id of [...copies.keys()]) drop(id)
      direct.clear()
    }}
}
// Copies left by a crash belong to nobody.
function erase(folder) {
  try {rmSync(folder,{recursive:true,force:true})} catch { /* The next start removes it. */ }
}
module.exports = {createCopies,erase}
