const {execFile} = require('node:child_process')
const {promisify} = require('node:util')
const run = promisify(execFile)
const {createKeyFinder} = require('../../packages/audio/key.mjs')
const {ffmpeg} = require('./ffmpeg.cjs')
const {reader} = require('./samples.cjs')

const window = 90

function musicTags(tags) {
  const tempo = Number((tags.bpm || tags.tbpm || tags.tempo || '').replace(',','.'))
  const key = tags.initialkey || tags.initial_key || tags.tkey || tags.key || tags['initial key']
  return {bpm:tempo>0 && tempo<1000 ? tempo : null, musicalKey:key?.slice(0,24)||null}
}

// One mono preview at a time. Bound decoding even for long sets.
// Long tracks are heard from their first third, because intros often hold only drums.
async function estimate(path,flags,duration,signal) {
  try {
    const {detectBeat} = await import('../../packages/audio/beat.mjs')
    const {stdout} = await run(ffmpeg,[...flags,'-nostdin','-threads','1',
      '-ss',String(Math.max(0,(duration-window)/3)),'-i',path,
      '-map','0:a:0','-t',String(window),'-ac','1','-ar','12000','-f','s16le','pipe:1'],
      {signal,encoding:'buffer',windowsHide:true,timeout:18000,maxBuffer:24000*(window+1)})
    let samples = new Int16Array(0)
    reader(all=>{samples = all})(stdout)
    const finder = createKeyFinder()
    finder.feed(samples)
    const peaks = new Uint8Array(Math.floor(samples.length/100))
    for (let i=0;i<peaks.length;i++) {
      let peak = 0
      for (let j=i*100;j<i*100+100;j++) peak=Math.max(peak,Math.abs(samples[j])/256)
      peaks[i]=peak
    }
    const bpm = detectBeat(peaks,peaks.length/120)?.bpm
    return {bpm:bpm ? Math.round(bpm*10)/10 : null,key:finder.result()??null}
  } catch { return {bpm:null,key:null} }
}
module.exports = {musicTags,estimate}
