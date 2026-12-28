const {execFile} = require('node:child_process')
const {promisify} = require('node:util')
const run = promisify(execFile)
const options = {encoding:'buffer',windowsHide:true,timeout:12000,maxBuffer:512*1024}
const flags = ['-v','error','-protocol_whitelist','file','-format_whitelist',
  'flac,wav,mp3,ogg,mov,mp4,m4a,3gp,3g2,mj2,aac,matroska,webm']

const {ffmpeg,ffprobe} = require('./ffmpeg.cjs')
const {musicTags,estimate} = require('./tempo.cjs')
const fields = 'title,artist,album,bpm,tbpm,tempo,initialkey,initial_key,initial key,key,tkey'
async function probe(path,signal) {
  const {stdout} = await run(ffprobe,[...flags,'-show_entries',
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
    const heard = await estimate(path,flags,Number(format.duration),signal)
    music.bpm ??= heard.bpm
    if (!music.musicalKey) music.measuredKey = heard.key
  }
  return {...music,title:tags.title||null,artist:tags.artist||null,album:tags.album||null,
    duration:Number(format.duration)||null,cover}
}
module.exports = {probe}
