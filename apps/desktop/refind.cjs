const { readdir } = require('node:fs/promises')
const { basename, extname, isAbsolute, join, normalize } = require('node:path')
const { info } = require('./locate.cjs')
const { formats } = require('./upkeep.cjs')

const parallel = 32
const deepest = 32
// Mac and Windows write accents differently and ignore the case of names.
const plain = text=>text.normalize('NFC').toLowerCase()
const parts = path=>plain(path).split(/[\\/]/).filter(Boolean)
const playable = path=>formats.includes(extname(path).slice(1).toLowerCase())

async function each(items,work,together=parallel) {
  let next = 0
  await Promise.all(Array.from({length:together},async()=>{
    while (next<items.length) await work(items[next++])
  }))
}
function index(paths) {
  const names = new Map()
  for (const path of paths) {
    const name = plain(basename(path))
    names.set(name,[...names.get(name)??[],path])
  }
  return names
}
// A folder that cannot be read is passed over. Links are not followed.
async function audio(folder,found=[],depth=0) {
  const items = await readdir(folder,{withFileTypes:true}).catch(()=>[])
  for (const item of items) {
    const path = join(folder,item.name)
    if (item.isFile() && playable(item.name)) found.push(path)
    else if (depth<deepest && item.isDirectory()) await audio(path,found,depth+1)
  }
  return found
}
function common(a,b) {
  let count = 0
  while (count<a.length && count<b.length && a.at(-1-count)===b.at(-1-count)) count++
  return count
}
// The same name is not enough, because many albums have an "01 Intro". The size or the folder must agree too.
async function choose({path,size,slack=0},names) {
  const wanted = parts(path)
  const fitting = []
  for (const twin of names.get(wanted.at(-1))??[]) {
    const data = await info(twin).catch(()=>undefined)
    if (!data) continue
    const score = common(wanted,parts(twin))+(Math.abs(size-data.size)<=slack ? 100 : 0)
    if (score>1) fitting.push({score,entry:{path:twin,...data}})
  }
  fitting.sort((a,b)=>b.score-a.score)
  return fitting.length && fitting[0].score!==fitting[1]?.score ? fitting[0].entry : undefined
}

// Finds the files of a collection made on another computer: at their old place, in the library or in a chosen folder.
async function refind(tracks,library) {
  const found = new Map()
  const look = async names=>each(tracks.filter(track=>track.path && !found.has(track)),async track=>{
    const entry = await choose(track,names)
    if (entry) found.set(track,entry)
  })
  await each(tracks,async track=>{
    for (const place of track.places??[track.path]) {
      if (!place || !isAbsolute(place) || /^[\\/]{2}/.test(place)) continue
      const path = normalize(place)
      const data = await info(path).catch(()=>undefined)
      if (data) return void found.set(track,{path,...data})
    }
  })
  await look(index(library))
  return {found,within:async folder=>look(index(await audio(folder)))}
}
module.exports = {refind,playable,each}
