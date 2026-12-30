const { existsSync } = require('node:fs')
const { join } = require('node:path')

// The Windows installer brings its own FFmpeg. Elsewhere the one of the system is used.
function program(name,resources=process.resourcesPath) {
  const own = resources && join(resources,'ffmpeg',name+'.exe')
  return own && existsSync(own) ? own : name
}
// Only local files of these kinds are opened.
const guarded = ['-v','error','-protocol_whitelist','file','-format_whitelist',
  'flac,wav,mp3,ogg,mov,mp4,m4a,3gp,3g2,mj2,aac,matroska,webm']
module.exports = {guarded,program,ffmpeg:program('ffmpeg'),ffprobe:program('ffprobe')}
