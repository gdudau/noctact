const {openAsBlob} = require('node:fs')
const {stat} = require('node:fs/promises')
const {extname} = require('node:path')
const {exact} = require('../../packages/audio/exact.mjs')
const types = {mp3:'mpeg',wav:'wav',flac:'flac',ogg:'ogg',oga:'ogg',opus:'ogg',m4a:'mp4',aac:'aac',webm:'webm'}

// The player asks for a file in many parts, so the lists of the last MP3 files are kept.
const lists = new Map()
const kept = 16
async function open(path) {
  const blob = await openAsBlob(path)
  const kind = extname(path).slice(1).toLowerCase()
  if (kind!=='mp3') return {blob,type:types[kind]}
  const key = JSON.stringify([path,blob.size,(await stat(path)).mtimeMs])
  const list = lists.get(key)??exact(async (at,length)=>
    new Uint8Array(await blob.slice(at,at+length).arrayBuffer()),blob.size).catch(()=>undefined)
  lists.delete(key)
  lists.set(key,list)
  if (lists.size>kept) lists.delete(lists.keys().next().value)
  const found = await list
  return found ? {blob:new Blob([found.head,blob.slice(found.start,found.end)]),type:'mp4'} : {blob,type:types[kind]}
}

async function respond(db,request) {
  const url = new URL(request.url)
  const match = /^\/(audio|art)\/(\d+)$/.exec(url.pathname)
  if (url.host!=='local' || !match || !['HEAD','GET'].includes(request.method)) return new Response(null,{status:404})
  const [,kind,id] = match
  const headers = {'Access-Control-Allow-Origin':'*','Cache-Control':'no-store'}
  if (kind==='art') {
    const data = db.cover(id)
    return data ? new Response(data,{headers:{...headers,'Content-Type':'image/jpeg'}}) : new Response(null,{status:404})
  }
  try {
    const path = db.path(id)
    if (!path) throw Error()
    const {blob,type} = await open(path)
    const size = blob.size
    const range = request.headers.get('range')
    let start = 0, end = size-1
    if (range) {
      const parts = /^bytes=(\d*)-(\d*)$/.exec(range)
      if (!parts || (!parts[1] && !parts[2])) return new Response(null,{status:416})
      start = parts[1] ? Number(parts[1]) : Math.max(0,size-Number(parts[2]))
      if (parts[1] && parts[2]) end = Math.min(end,Number(parts[2]))
      if (start>end) return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}})
      headers['Content-Range'] = 'bytes '+start+'-'+end+'/'+size
    }
    headers['Content-Type'] = 'audio/'+type
    headers['Accept-Ranges'] = 'bytes'
    headers['Content-Length'] = String(end-start+1)
    const body = request.method==='HEAD' ? null : blob.slice(start,end+1)
    return new Response(body,{status:range?206:200,headers})
  } catch {
    return new Response(null,{status:404,headers})
  }
}
module.exports = {respond}
