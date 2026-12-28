const {readFile,writeFile,stat} = require('node:fs/promises')
const {basename,dirname,extname,isAbsolute,normalize,relative,resolve,sep,win32} = require('node:path')
const {fileURLToPath} = require('node:url')
const {info} = require('./locate.cjs')
const { tr } = require('../../packages/language/translate.mjs')

const largest = 8*1024*1024
const network = path=>/^[\\/]{2}/.test(path)
const flat = text=>String(text??'').replace(/[\r\n]+/g,' ').trim()

// Newer files use UTF-8. Older players wrote the Windows code page.
function decode(data) {
  try {return new TextDecoder('utf-8',{fatal:true}).decode(data)}
  catch {return new TextDecoder('windows-1252').decode(data)}
}

function parse(text) {
  return text.replace(/^\uFEFF/,'').split(/\r\n|\r|\n/).map(line=>line.trim())
    .filter(line=>line && !line.startsWith('#'))
}

// Files next to the playlist are written relative to it, so the folder can be moved as a whole.
function format(tracks,target) {
  const folder = dirname(target)
  const lines = ['#EXTM3U']
  for (const {path,title,artist,duration} of tracks) {
    const near = relative(folder,path)
    const inside = near && !near.startsWith('..') && !isAbsolute(near)
    lines.push('#EXTINF:'+(duration ? Math.round(duration) : -1)+','+[artist,title].map(flat).filter(Boolean).join(' - '))
    lines.push(!inside ? path : /^[#\s]/.test(near) ? '.'+sep+near : near)
  }
  return lines.join('\n')+'\n'
}

// All readings of one line, most likely first.
function candidates(line,folder) {
  if (/^file:/i.test(line)) {
    try {return [fileURLToPath(line)]} catch {return []}
  }
  if (/^[a-z][a-z\d+.-]+:\/\//i.test(line)) return []
  const paths = [resolve(folder,line)]
  // A playlist from Windows uses backslashes, which are ordinary characters on Linux.
  if (sep==='/' && line.includes('\\') && !win32.isAbsolute(line)) paths.push(resolve(folder,line.replaceAll('\\','/')))
  return paths.map(normalize)
}

// Finds the files of a playlist. When a path is gone, a library file with the same unique name replaces it.
async function find(lines,folder,library) {
  const known = new Map(library.map(file=>[file.path,file]))
  const names = new Map()
  for (const {path} of library) {
    const name = basename(path).toLowerCase()
    names.set(name,names.has(name) ? null : path)
  }
  const found = []
  let lost = 0
  for (const line of lines) {
    let entry
    const paths = candidates(line,folder)
    const twin = names.get(win32.basename(line).toLowerCase())
    for (const path of twin ? [...paths,twin] : paths) {
      // A network address from an unknown file is not contacted.
      if (network(path) && !known.has(path)) continue
      // A library track on a disconnected drive keeps its place.
      entry = await info(path).then(data=>({path,...data}),()=>known.get(path))
      if (entry) break
    }
    if (entry) found.push(entry)
    else lost++
  }
  return {found,lost}
}

async function load(db,file) {
  if ((await stat(file)).size>largest) throw Error(tr('Fișier prea mare'))
  const lines = parse(decode(await readFile(file)))
  const {found,lost} = await find(lines,dirname(file),db.files())
  const rows = db.insert(found)
  const missed = lost+found.length-rows.length
  if (!rows.length) return {rows,missed}
  return {rows,missed,...db.collect(basename(file,extname(file)),rows.map(row=>row.id)),lists:db.change({})}
}

async function save(db,id,file) {
  const list = db.entries(id)
  if (!list) throw Error(tr('Playlist inexistent'))
  await writeFile(file,format(list.tracks,file))
  return {name:basename(file),count:list.tracks.length,away:list.away}
}
module.exports = {parse,decode,format,find,load,save}
