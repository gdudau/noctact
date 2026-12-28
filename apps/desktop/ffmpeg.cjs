const { existsSync } = require('node:fs')
const { join } = require('node:path')

// The Windows installer brings its own FFmpeg. Elsewhere the one of the system is used.
function program(name,resources=process.resourcesPath) {
  const own = resources && join(resources,'ffmpeg',name+'.exe')
  return own && existsSync(own) ? own : name
}
module.exports = {program,ffmpeg:program('ffmpeg'),ffprobe:program('ffprobe')}
