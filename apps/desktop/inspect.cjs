const {spawn} = require('node:child_process')
const {setPriority} = require('node:os')
const {access} = require('node:fs/promises')
const {createInspector} = require('../../packages/audio/flaws.mjs')
const {ffmpeg,guarded} = require('./ffmpeg.cjs')
const {reader} = require('./samples.cjs')

// The size of the header, once it is complete. FFmpeg may write other parts before the sound.
function header(data) {
  let at = 12
  let shape
  while (at+8<=data.length) {
    const name = data.toString('latin1',at,at+4), size = data.readUInt32LE(at+4)
    if (name==='data') return shape && {...shape,start:at+8}
    if (name==='fmt ' && at+16<=data.length) shape = {channels:data.readUInt16LE(at+10),rate:data.readUInt32LE(at+12)}
    at += 8+size+size%2
  }
}

// Decodes the whole file as it is, without changing its rate, because that would hide what is searched for.
// A file that is there but cannot be decoded is an answer too.
async function inspect(path,duration,signal) {
  await access(path)
  return new Promise((resolve,reject)=>{
    const child = spawn(ffmpeg,[...guarded,'-nostdin','-threads','1','-i',path,'-map','0:a:0','-c:a','pcm_s16le','-f','wav','pipe:1'],
      {signal,windowsHide:true,stdio:['ignore','pipe','ignore']})
    if (child.pid) try {setPriority(child.pid,10)} catch { /* It already ended. */ }
    let head = Buffer.alloc(0), inspector, rest = new Int16Array(0), channels = 1
    const feed = reader(samples=>{
      // A chunk may end between the channels of the same moment.
      const all = rest.length ? new Int16Array(rest.length+samples.length) : samples
      if (rest.length) {
        all.set(rest)
        all.set(samples,rest.length)
      }
      const whole = all.length-all.length%channels
      rest = all.slice(whole)
      inspector.feed(all.subarray(0,whole))
    })
    child.stdout.on('data',chunk=>{
      if (inspector) return feed(chunk)
      head = Buffer.concat([head,chunk])
      const shape = header(head)
      if (!shape) return
      channels = shape.channels
      inspector = createInspector(shape.rate,channels,duration)
      feed(head.subarray(shape.start))
    })
    child.on('error',reject)
    child.on('close',code=>{
      if (signal?.aborted) return reject(signal.reason)
      const facts = inspector?.result()
      resolve(code || !facts?.seconds ? {broken:true} : facts)
    })
  })
}
module.exports = {inspect}
