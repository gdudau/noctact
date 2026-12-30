const { createHash } = require('node:crypto')
const { mkdirSync } = require('node:fs')
const { readFile, readdir, rename, rm, stat, utimes, writeFile } = require('node:fs/promises')
const { join } = require('node:path')
const { promisify } = require('node:util')
const zlib = require('node:zlib')

const gzip = promisify(zlib.gzip), gunzip = promisify(zlib.gunzip)
// Raise it when the analysis changes, so older answers are not used.
const version = 2

// Waveforms already measured, one small file each. Losing the folder only costs a new analysis.
function createWaves(folder,most=1000) {
  mkdirSync(folder,{recursive:true})
  // A changed file has another size or date, so it is measured again.
  async function place(path,duration) {
    const {size,mtimeMs} = await stat(path)
    return join(folder,createHash('sha1').update(JSON.stringify([version,path,size,mtimeMs,Math.round(duration*10)])).digest('hex'))
  }
  async function read(path,duration) {
    try {
      const file = await place(path,duration)
      const data = await gunzip(await readFile(file))
      const start = 4+data.readUInt32LE(0)
      const {count,notes,level,key} = JSON.parse(data.toString('utf8',4,start))
      const middle = start+count, end = middle+count*3
      if (data.length!==end+notes) return
      const now = new Date()
      void utimes(file,now,now).catch(()=>{})
      return {peaks:new Uint8Array(data.subarray(start,middle)),bands:new Uint8Array(data.subarray(middle,end)),
        tones:new Uint8Array(data.subarray(end)),level,key}
    } catch { /* Not measured yet, or damaged. */ }
  }
  async function write(path,duration,{peaks,bands,tones,level,key}) {
    const file = await place(path,duration)
    const head = Buffer.from(JSON.stringify({count:peaks.length,notes:tones.length,level,key}))
    const length = Buffer.alloc(4)
    length.writeUInt32LE(head.length)
    await writeFile(file+'.tmp',await gzip(Buffer.concat([length,head,peaks,bands,tones])))
    await rename(file+'.tmp',file)
  }
  // The ones not used for the longest time leave first.
  async function prune() {
    const files = await Promise.all((await readdir(folder)).map(async name=>{
      const path = join(folder,name)
      return {path,time:(await stat(path)).mtimeMs}
    }))
    files.sort((a,b)=>b.time-a.time)
    await Promise.all(files.slice(most).map(({path})=>rm(path,{force:true})))
  }
  return {read,write,prune}
}
module.exports = {createWaves}
