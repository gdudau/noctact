const { spawn } = require('node:child_process')
const { tr } = require('../../packages/language/translate.mjs')
const { createKeyFinder } = require('../../packages/audio/key.mjs')
const { createBands } = require('../../packages/audio/bands.mjs')
const { createTones } = require('../../packages/audio/tones.mjs')
const { ffmpeg } = require('./ffmpeg.cjs')
const { output } = require('./sounds.cjs')
const { reader } = require('./samples.cjs')

const formats = 'flac,wav,mp3,ogg,mov,mp4,m4a,3gp,3g2,mj2,aac,matroska,webm'

// The summary at the end of the FFmpeg log. Silence reports -70 LUFS or -inf.
function level(log) {
  const summary = log.slice(log.lastIndexOf('Summary:'))
  const read = name=>Number(summary.match(new RegExp('\\b'+name+':\\s+(-?[\\d.]+) '))?.[1]??NaN)
  const loudness = read('I'), peak = read('Peak')
  if (loudness>-70 && Number.isFinite(peak)) return {loudness,peak}
}

// File is a path or a stream. FFmpeg opens a path itself, because some M4A files keep their index at the end
// and cannot be read in order.
// Sound is the path of a file for the whole decoded track, written in the same pass.
// One unsigned 8-bit amplitude envelope, at most 256 KiB per deck, and three times as much for its colours.
function analyze(file, duration, signal, sound) {
  const count = Math.min(262144, Math.ceil(duration * 120))
  const peaks = new Uint8Array(count)
  const local = typeof file==='string'
  const finder = createKeyFinder()
  const bands = createBands(count,12000)
  const tones = createTones()
  let offset = 0
  let log = ''
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpeg, [
      '-nostdin', '-hide_banner', '-nostats', '-loglevel', 'info', '-threads', '1',
      '-protocol_whitelist', ...(local ? ['file','-format_whitelist',formats,'-i','file:'+file] : ['pipe','-i','pipe:0']), '-map', '0:a:0',
      '-af', 'ebur128=peak=sample:framelog=verbose',
      '-ac', '1', '-ar', '12000', '-f', 's16le', 'pipe:1', ...(sound ? output(sound) : [])
    ], { windowsHide: true, signal, stdio: [local ? 'ignore' : 'pipe','pipe','pipe'] })
    if (!local) {
      file.on('error', () => child.kill())
      child.stdin.on('error', () => file.destroy())
      file.pipe(child.stdin)
    }
    child.stderr.on('data', chunk => { log = (log+chunk).slice(-4096) })
    child.stdout.on('data', reader(samples => {
      for (const sample of samples) {
        const bin = Math.min(count-1, Math.floor(offset++ * count / (duration * 12000)))
        peaks[bin] = Math.max(peaks[bin], Math.abs(sample)/256)
        bands.feed(sample,bin)
      }
      finder.feed(samples)
      tones.feed(samples)
    }))
    child.on('error', reject)
    child.on('close', code => {
      if (!local) file.destroy()
      if (code || signal.aborted || !offset) reject(new Error(tr('Analiză indisponibilă')))
      else resolve({peaks,bands:bands.result(),tones:tones.result(),level:level(log),key:finder.result()})
    })
  })
}
module.exports = { analyze, level }
