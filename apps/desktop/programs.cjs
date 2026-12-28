const { readFile, stat } = require('node:fs/promises')
const rekordbox = require('./rekordbox.cjs')
const traktor = require('./traktor.cjs')
const serato = require('./serato.cjs')
const { facts } = require('./seratoTags.cjs')
const { invalid } = require('./xml.cjs')
const { word } = require('../../packages/language/translate.mjs')

const largest = 400*1024*1024
const document = parse=>async file=>{
  if ((await stat(file)).size>largest) throw invalid()
  return parse(await readFile(file,'utf8'))
}
const file = (name,extension)=>({properties:['openFile'],filters:[{name,extensions:[extension]}]})

// How each program is asked for its collection. "Facts" are read from the audio files, once they are found.
const programs = {
  rekordbox:{name:'Rekordbox',title:word('Alege colecția exportată din Rekordbox'),pick:file('Rekordbox XML','xml'),read:document(rekordbox.parse)},
  traktor:{name:'Traktor',title:word('Alege fișierul collection.nml din Traktor'),pick:file('Traktor NML','nml'),read:document(traktor.parse)},
  serato:{name:'Serato',title:word('Alege directorul _Serato_'),pick:{properties:['openDirectory','showHiddenFiles']},read:serato.read,facts}
}
module.exports = {programs}
