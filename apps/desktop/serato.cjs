const { readFile, readdir } = require('node:fs/promises')
const { basename, dirname, join, parse:split } = require('node:path')
const { camelot } = require('../../packages/audio/harmony.mjs')
const { title } = require('./foreign.cjs')
const { invalid } = require('./xml.cjs')

// The library of Serato: the file "database V2" and one file for each crate, in the folder _Serato_.
// Cues and grids are not there, but inside every audio file.
const home = '_Serato_'

// Both files are chains of fields: a name of four letters, a length and the content.
function* fields(data) {
  for (let at=0;at+8<=data.length;) {
    const end = at+8+data.readUInt32BE(at+4)
    if (end>data.length) return
    yield [data.toString('latin1',at,at+4),data.subarray(at+8,end)]
    at = end
  }
}
const text = data=>new TextDecoder('utf-16be').decode(data).replace(/\0+$/,'')
const records = data=>[...fields(data)].filter(([name])=>name==='otrk').map(([,inside])=>new Map(fields(inside)))

// Paths have no drive: they start from the disk that holds the folder.
function track(path,folder,key) {
  const clean = path.replace(/^\/+/,''), found = camelot(key)
  return {id:clean,location:clean,path:clean,places:[...new Set([dirname(folder),split(folder).root].map(base=>join(base,clean)))],
    cues:[],rating:null,tags:null,key:found ? found.n+(found.minor?'A':'B') : null}
}

async function read(chosen) {
  const inside = join(chosen,home)
  const folder = basename(chosen)!==home && await readdir(inside).then(()=>true,()=>false) ? inside : chosen
  const database = await readFile(join(folder,'database V2')).catch(()=>undefined)
  const names = (await readdir(join(folder,'Subcrates')).catch(()=>[])).filter(name=>name.endsWith('.crate')).sort()
  if (!database && !names.length) throw invalid()
  const tracks = new Map(), lists = []
  for (const record of database ? records(database) : []) {
    const path = record.get('pfil')
    if (!path) continue
    const item = track(text(path),folder,record.has('tkey') ? text(record.get('tkey')) : '')
    tracks.set(item.id,item)
  }
  for (const name of names) {
    const keys = []
    for (const record of records(await readFile(join(folder,'Subcrates',name)))) {
      if (!record.has('ptrk')) continue
      const item = track(text(record.get('ptrk')),folder)
      if (!tracks.has(item.id)) tracks.set(item.id,item)
      keys.push(item.id)
    }
    const parts = name.slice(0,-6).split('%%')
    lists.push({name:title(parts.slice(0,-1),parts.at(-1)),byPlace:false,keys})
  }
  return {tracks:[...tracks.values()],lists}
}
module.exports = {read}
