const {createHash} = require('node:crypto')
const { tr } = require('../language/translate.mjs')

const valid = value=>typeof value==='string' && /^[\w.-]{1,128}$/.test(value)
const separator = ':audio:'
const text = (value,max=300)=>typeof value==='string' ? value.slice(0,max) : ''
const positive = value=>Number.isFinite(value) && value>0 ? value : null

// Notes and saved sessions use it. The identity of a server does not change with its address.
const scope = ({server,userId,identity})=>
  createHash('sha256').update(JSON.stringify([identity||server,userId])).digest('hex')

// Keeps only known fields and remembers where the audio of each track is.
function rows(state,items) {
  if (!Array.isArray(items)) return
  const tracks = []
  for (const item of items.slice(0,100)) {
    if (!valid(item?.id) || typeof item.audio?.path!=='string') continue
    const id = state.id+'/'+item.id
    const cover = typeof item.cover?.path==='string' ? {path:item.cover.path,headers:item.cover.headers} : undefined
    state.known.set(id,{path:item.audio.path,headers:item.audio.headers,cover})
    const size = item.size
    tracks.push({id,...(cover && {art:true}),format:text(item.format,40),genres:text(item.genres),year:positive(item.year),
      bitrate:positive(item.bitrate),noteKey:state.scope+separator+item.id,
      name:text(item.name)||tr('Fără titlu'),artist:text(item.artist),album:text(item.album),
      duration:positive(item.duration),size:Number.isSafeInteger(size) && size>0 ? size : 0})
  }
  return tracks
}

// Saved keys contain the server and the user. Keys of another account are ignored.
function ownIds(state,keys) {
  if (!Array.isArray(keys)) return []
  const prefix = state.scope+separator
  const ids = keys.filter(key=>typeof key==='string' && key.startsWith(prefix)).map(key=>key.slice(prefix.length))
  return [...new Set(ids)].filter(valid).slice(0,600)
}

function lists(state,items) {
  if (!Array.isArray(items)) return []
  return items.filter(item=>valid(item?.id)).slice(0,500)
    .map(({id,name})=>({name:text(name)||tr('Fără nume'),key:state.scope+':playlist:'+id}))
}
module.exports = {rows,ownIds,lists,scope,valid}
