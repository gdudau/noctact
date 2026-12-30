const {execFile,spawn} = require('node:child_process')
const {ffmpeg} = require('./ffmpeg.cjs')
const {fault} = require('../../packages/recording/fault.cjs')

const modes = {cbr:[128,160,192,224,256,320],abr:[128,160,192,224,256],vbr:[0,2,4]}
const rates = [32000,44100,48000]

const valid = ({mode,bitrate,quality,rate,joint}={})=>Object.hasOwn(modes,mode) &&
  modes[mode].includes(mode==='vbr' ? quality : bitrate) && (rate===0 || rates.includes(rate)) && typeof joint==='boolean'

function options({mode,bitrate,quality,rate,joint},mix) {
  const amount = mode==='vbr' ? ['-q:a',quality] : ['-b:a',bitrate+'k','-abr',mode==='abr' ? 1 : 0]
  return ['-c:a','libmp3lame',...amount,'-compression_level',2,'-joint_stereo',joint ? 1 : 0,
    '-ar',rate||(rates.includes(mix) ? mix : 48000)].map(String)
}

// A good answer is kept. After a bad one the user may install FFmpeg, so it is asked again.
let known = false
function available(program=ffmpeg) {
  if (known && program===ffmpeg) return Promise.resolve(true)
  return new Promise(done=>execFile(program,['-hide_banner','-encoders'],{windowsHide:true,timeout:8000},(error,text)=>{
    const found = !error && text.includes('libmp3lame')
    if (program===ffmpeg) known = found
    done(found)
  }))
}

// FFmpeg encodes in its own process, from a pipe. If the application dies, the pipe closes
// and FFmpeg still completes the file.
async function mp3File({file,path,title},mix,settings,{program=ffmpeg}) {
  if (!await available(program)) throw fault('FFMPEG')
  // The empty file only reserved the name.
  await file.close()
  const child = spawn(program,['-nostdin','-hide_banner','-nostats','-loglevel','error',
    '-f','f32le','-ar',String(mix),'-ac','2','-i','pipe:0',...options(settings,mix),
    '-id3v2_version','3','-metadata','title='+title,'-flush_packets','1','-f','mp3','-y','file:'+path
  ],{windowsHide:true,stdio:['pipe','ignore','pipe']})
  let log = '', frames = 0, over = false
  child.stderr.on('data',text=>{log = (log+text).slice(-4096)})
  // A broken pipe is explained by the exit code.
  child.stdin.on('error',()=>{})
  const closed = new Promise(done=>{
    child.on('error',()=>done(-1))
    child.on('close',done)
  }).then(code=>{
    over = true
    return code
  })
  const reason = ()=>fault(/No space left/i.test(log) ? 'ENOSPC' : 'MP3')
  return {
    async seal() {},
    async append(samples) {
      if (over) throw reason()
      const data = Buffer.from(samples.buffer,samples.byteOffset,samples.byteLength)
      if (!child.stdin.write(data)) await Promise.race([closed,new Promise(done=>child.stdin.once('drain',done))])
      if (over) throw reason()
      frames += samples.length/2
    },
    async end() {
      child.stdin.end()
      if (await closed!==0) throw reason()
    },
    seconds:()=>frames/mix
  }
}
module.exports = {available,mp3File,options,valid}
