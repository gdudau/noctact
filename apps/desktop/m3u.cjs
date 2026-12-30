const {readFile,writeFile,stat} = require('node:fs/promises')
const {basename,dirname} = require('node:path')
const {info} = require('./locate.cjs')
const {format,gather} = require('./m3uText.cjs')
const { tr } = require('../../packages/language/translate.mjs')

const largest = 8*1024*1024

async function load(db,file) {
  if ((await stat(file)).size>largest) throw Error(tr('Fișier prea mare'))
  return gather(db,{data:await readFile(file),folder:dirname(file),name:basename(file)},info)
}

async function save(db,id,file) {
  const list = db.entries(id)
  if (!list) throw Error(tr('Playlist inexistent'))
  await writeFile(file,format(list.tracks,file))
  return {name:basename(file),count:list.tracks.length,away:list.away}
}
module.exports = {load,save}
