const {mkdir,open,statfs,unlink} = require('node:fs/promises')
const {join} = require('node:path')
const {fault} = require('../../packages/recording/fault.cjs')
const {mp3File} = require('./mp3File.cjs')
const {session,label,reserve} = require('../../packages/recording/session.cjs')
const {wavFile} = require('../../packages/recording/wavFile.cjs')

const room = async folder=>{
  const {bavail,bsize} = await statfs(folder)
  return bavail*bsize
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

// The type of the file decides how the mix is encoded.
async function record(folder,mix,{type,...settings},{failed,pace,free=room,date=new Date(),...more}={}) {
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
  return session({name,file,output,failed,pace,free:()=>free(folder)})
}
module.exports = {record}
