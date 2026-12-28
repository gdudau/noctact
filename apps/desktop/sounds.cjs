const { spawn } = require('node:child_process')
const { mkdirSync, rmSync } = require('node:fs')
const { open, rm } = require('node:fs/promises')
const { join } = require('node:path')
const { ffmpeg } = require('./ffmpeg.cjs')

const rate = 24000
// About 260 MB on disk for the longest set. Past it the platter is silent.
const longest = 90*60
const seconds = 12
const output = path=>['-map','0:a:0','-t',String(longest),'-ac','1','-ar',String(rate),'-f','s16le','-y',path]

// Only the sound, for a track whose waveform is already known. Input is a path or a stream.
function decode(input,path,signal) {
  const local = typeof input==='string'
  return new Promise((resolve,reject)=>{
    const child = spawn(ffmpeg,['-nostdin','-v','error','-threads','1','-protocol_whitelist',local ? 'file' : 'pipe',
      '-i',local ? 'file:'+input : 'pipe:0',...output(path)],{windowsHide:true,signal,stdio:[local ? 'ignore' : 'pipe','ignore','ignore']})
    if (!local) {
      input.on('error',()=>child.kill())
      child.stdin.on('error',()=>input.destroy())
      input.pipe(child.stdin)
    }
    child.on('error',reject)
    child.on('close',code=>{
      if (!local) input.destroy()
      if (code) reject(Error('decode'))
      else resolve()
    })
  })
}

// The decoded sound of each deck waits on disk, so the hand on the platter can be heard at once,
// in any direction, without keeping whole tracks in memory.
function createSounds(folder) {
  rmSync(folder,{recursive:true,force:true})
  mkdirSync(folder,{recursive:true})
  const decks = new Map()
  let count = 0
  function drop(index) {
    const path = decks.get(index)?.path
    decks.delete(index)
    // Windows keeps a file that is still written. The next start removes it.
    if (path) void rm(path,{force:true}).catch(()=>{})
  }
  function begin(index,id) {
    drop(index)
    const path = join(folder,index+'-'+ ++count+'.pcm')
    decks.set(index,{id,path})
    return path
  }
  // A short piece from the given second. It may be shorter while the file is still being decoded.
  async function read(index,at) {
    const file = await open(decks.get(index)?.path??'').catch(()=>null)
    if (!file) return null
    try {
      const data = Buffer.alloc(seconds*rate*2)
      const {bytesRead} = await file.read(data,0,data.length,Math.round(at*rate)*2)
      return new Uint8Array(data.subarray(0,bytesRead & ~1))
    } finally {
      await file.close()
    }
  }
  return {begin,drop,read,holds:(index,id)=>decks.get(index)?.id===id,
    clear() {
      decks.clear()
      try {rmSync(folder,{recursive:true,force:true})} catch { /* The next start removes it. */ }
    }}
}
module.exports = {createSounds,decode,output,rate}
