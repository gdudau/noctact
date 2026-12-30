const {execFile} = require('node:child_process')
const {promisify} = require('node:util')
const run = promisify(execFile)
const options = {encoding:'buffer',windowsHide:true,timeout:12000,maxBuffer:512*1024}
const {ffmpeg,ffprobe,guarded:flags} = require('./ffmpeg.cjs')
const {hear} = require('./tempo.cjs')
const {musicTags,fields:music} = require('./musicTags.cjs')
const fields = ['title','artist','album',...music].join()
async function probe(path,signal) {
  // Without export_all, FFprobe leaves out the tempo that iTunes writes in M4A.
  const {stdout} = await run(ffprobe,[...flags,'-export_all','1','-show_entries',
    `format=duration:format_tags=${fields}:stream_tags=${fields}:stream_disposition=attached_pic`,
    '-of','json','-i',path],options)
  const {format={},streams=[]} = JSON.parse(stdout.toString())
  const tags = {}
  for (const source of [streams[0]?.tags,format.tags]) {
    for (const [k,v] of Object.entries(source??{})) tags[k.toLowerCase()]=String(v).trim().slice(0,512)
  }
  let cover = null
  const i = streams.findIndex(s=>s.disposition?.attached_pic)
  if (i>=0) {
    try {
      const image = await run(ffmpeg,[...flags,'-nostdin','-threads','1','-i',path,
        '-map','0:'+i,'-frames:v','1','-vf','scale=144:144:force_original_aspect_ratio=decrease',
        '-f','image2pipe','-c:v','mjpeg','pipe:1'],options)
      if (image.stdout.length) cover = image.stdout
    } catch { /* Tags remain usable without a thumbnail. */ }
  }
  const music = musicTags(tags)
  music.tagBpm = music.bpm
  music.measuredKey = null
  if ((!music.bpm || !music.musicalKey) && Number(format.duration)>=6) {
    // Without an answer the names are still useful, and the background analysis tries again.
    const heard = await hear(path,Number(format.duration),signal).catch(()=>undefined)
    music.bpm ??= heard?.bpm??null
    if (!music.musicalKey) music.measuredKey = heard?.key??null
    music.energy = heard?.energy??null
    music.heard = !!heard
  }
  return {...music,title:tags.title||null,artist:tags.artist||null,album:tags.album||null,
    duration:Number(format.duration)||null,cover}
}
module.exports = {probe}
