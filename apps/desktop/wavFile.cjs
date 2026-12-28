const {channels,encode,header} = require('../../packages/recording/wav.cjs')
const {resampler} = require('../../packages/recording/resample.cjs')
const {fault} = require('./fault.cjs')

// Sizes in a WAV header have 32 bits. The margin holds the header itself.
const largest = 0xffffffff-1024

async function put(file,data,position) {
  for (let done=0;done<data.length;) {
    done += (await file.write(data,done,data.length-done,position+done)).bytesWritten
  }
}

// The header is refreshed at every seal, so after a crash the file still opens and holds
// everything up to the last one. Rate 0 keeps the rate of the mix.
async function wavFile({file},mix,settings,{limit=largest}) {
  const kind = {...settings,rate:settings.rate||mix}
  const frame = channels*kind.bits/8
  const start = header(kind,0).length
  const convert = kind.rate===mix ? undefined : resampler(mix,kind.rate)
  let size = 0, sealed = 0
  async function seal() {
    await put(file,header(kind,size),0)
    await file.datasync()
    sealed = size
  }
  async function append(samples) {
    const data = encode(kind,samples)
    if (size+data.length>limit) throw fault('LIMIT')
    await put(file,data,start+size)
    size += data.length
  }
  await seal()
  return {
    seal,
    append:samples=>append(convert ? convert.push(samples) : samples),
    async end(whole) {
      try {if (convert && whole) await append(convert.end())}
      finally {
        // On a full disk the last header stays valid, only shorter.
        await file.truncate(start+size)
        await seal()
      }
    },
    seconds:()=>sealed/frame/kind.rate
  }
}
module.exports = {wavFile}
