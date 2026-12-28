const {mkdir,open,statfs,unlink} = require('node:fs/promises')
const {join} = require('node:path')
const {fault} = require('./fault.cjs')
const {mp3File} = require('./mp3File.cjs')
const {wavFile} = require('./wavFile.cjs')

const reserve = 128*1024*1024
const backlog = 32*1024*1024

const room = async folder=>{
  const {bavail,bsize} = await statfs(folder)
  return bavail*bsize
}

function label(date) {
  const two = value=>String(value).padStart(2,'0')
  return 'NOCTACT '+[date.getFullYear(),two(date.getMonth()+1),two(date.getDate())].join('-')+' '+
    [date.getHours(),date.getMinutes(),date.getSeconds()].map(two).join('-')
}
// An existing recording is never overwritten.
async function create(folder,date,type) {
  for (let i=1;i<100;i++) {
    const title = label(date)+(i>1 ? ' ('+i+')' : ''), name = title+'.'+type
    const path = join(folder,name)
    try {return {title,name,path,file:await open(path,'wx')}}
    catch (error) {if (error.code!=='EEXIST') throw error}
  }
  throw fault('EEXIST')
}

// The mix arrives as interleaved stereo float samples. Blocks are written in order, one at a time.
// The type of the file decides how they are encoded.
async function record(folder,mix,{type,...settings},{failed=()=>{},pace=4000,free=room,date=new Date(),...more}={}) {
  await mkdir(folder,{recursive:true})
  if (await free(folder)<reserve*2) throw fault('ENOSPC')
  const target = await create(folder,date,type)
  const {name,file,path} = target
  let output
  try {output = await (type==='mp3' ? mp3File : wavFile)(target,mix,settings,more)}
  catch (error) {
    await file.close().catch(()=>{})
    // Nothing was recorded, so the new empty file goes away.
    await unlink(path).catch(()=>{})
    throw error
  }
  let waiting = 0, last = Date.now()
  let problem, ending
  let chain = Promise.resolve()
  function fail(code) {
    if (problem) return
    problem = code
    // During a requested stop the problem is part of its answer.
    if (!ending) void finish().then(failed)
  }
  async function step(samples) {
    if (problem) return
    await output.append(samples)
    if (Date.now()-last<pace) return
    await output.seal()
    last = Date.now()
    if (await free(folder)<reserve) throw fault('ENOSPC')
  }
  function write(samples) {
    if (problem || ending) return
    const {byteLength} = samples
    if (waiting+byteLength>backlog) return fail('SLOW')
    waiting += byteLength
    chain = chain.then(()=>step(samples)).catch(error=>fail(error.code??'EIO')).finally(()=>{waiting -= byteLength})
  }
  function finish() {
    ending ??= chain.catch(()=>{}).then(async()=>{
      try {await output.end(!problem)}
      catch (error) {problem ??= error.code??'EIO'}
      await file.close().catch(()=>{})
      return {name,seconds:output.seconds(),problem}
    })
    return ending
  }
  return {name,write,finish}
}
module.exports = {record}
