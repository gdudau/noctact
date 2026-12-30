const {execFile} = require('node:child_process')
const {setPriority} = require('node:os')
const {Readable} = require('node:stream')
const {pipeline} = require('node:stream/promises')
const {estimate,rate,span:window} = require('../../packages/audio/estimate.mjs')
const {ffmpeg,guarded} = require('./ffmpeg.cjs')
const {reader} = require('./samples.cjs')

// One mono preview at a time. Bound decoding even for long sets.
// Long tracks are heard from their first third, because intros often hold only drums.
// A calm one leaves the processor to the sound and to the window.
// Instead of a path it takes the open answer of a server. That is read only as far as the preview goes, never to the disk.
function hear(source,duration,signal,calm=false) {
  const live = typeof source!=='string', from = String(Math.max(0,(duration-window)/3))
  return new Promise((resolve,reject)=>{
    const child = execFile(ffmpeg,[...guarded.map(item=>live && item==='file' ? 'pipe' : item),...(live ? [] : ['-nostdin']),'-threads','1',
      ...(live ? ['-i','pipe:0','-ss',from] : ['-ss',from,'-i',source]),
      '-map','0:a:0','-t',String(window),'-ac','1','-ar',String(rate),'-f','s16le','pipe:1'],
      {signal,encoding:'buffer',windowsHide:true,timeout:live ? 180000 : calm ? 60000 : 18000,maxBuffer:2*rate*(window+1)},(error,stdout)=>{
        if (error) return reject(error)
        let samples = new Int16Array(0)
        reader(all=>{samples = all})(stdout)
        resolve(estimate(samples))
      })
    // FFmpeg stops reading when it has enough, and that also closes the answer.
    if (live) pipeline(Readable.fromWeb(source),child.stdin).catch(()=>{})
    if (calm && child.pid) try {setPriority(child.pid,10)} catch { /* It already ended. */ }
  })
}
module.exports = {hear}
