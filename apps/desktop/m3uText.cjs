const {basename,dirname,extname,isAbsolute,normalize,relative,resolve,sep,win32} = require('node:path')
const {fileURLToPath} = require('node:url')

// The content of M3U files. The disk is left to the caller, because Android has another way to reach it.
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
// Without a known target, every path stays whole.
function format(tracks,target) {
  const lines = ['#EXTM3U']
  for (const {path,title,artist,duration} of tracks) {
    const near = target && relative(dirname(target),path)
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

// Of several files with the same name, the one whose folders agree the most with the line, if it is only one.
const parts = path=>path.toLowerCase().split(/[\\/]+/).filter(part=>part && part!=='.').reverse()
function closest(line,paths=[]) {
  if (paths.length<2) return paths[0]
  const wanted = parts(line)
  const scores = paths.map(path=>{
    const own = parts(path), end = wanted.findIndex((part,i)=>part!==own[i])
    return end<0 ? wanted.length : end
  })
  const best = Math.max(...scores)
  return scores.filter(score=>score===best).length===1 ? paths[scores.indexOf(best)] : undefined
}

// Finds the files of a playlist. When a path is gone, a library file with the same name replaces it.
// info tells the size and the date of a file, and refuses what is not a track.
async function find(lines,folder,library,info) {
  const known = new Map(library.map(file=>[file.path,file]))
  const names = new Map()
  for (const {path} of library) {
    const name = basename(path).toLowerCase()
    if (names.has(name)) names.get(name).push(path)
    else names.set(name,[path])
  }
  const found = []
  let lost = 0
  for (const line of lines) {
    let entry
    const paths = candidates(line,folder)
    const written = /^file:/i.test(line) && paths[0] || line
    const twin = closest(written,names.get(win32.basename(written).toLowerCase()))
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

// Makes a playlist from the content of a file.
async function gather(db,{data,folder,name,library=db.files()},info) {
  const {found,lost} = await find(parse(decode(data)),folder,library,info)
  const rows = db.insert(found)
  const missed = lost+found.length-rows.length
  if (!rows.length) return {rows,missed}
  return {rows,missed,...db.collect(basename(name,extname(name)),rows.map(row=>row.id)),lists:db.change({})}
}
const fileName = name=>name.replace(/[<>:"/\\|?*]/g,'-')+'.m3u8'
module.exports = {parse,decode,format,find,gather,fileName}
