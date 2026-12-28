const { lstat,open,readdir,stat } = require('node:fs/promises')
const { join } = require('node:path')
const { openZip } = require('./zip.cjs')
const { tr } = require('../language/translate.mjs')

const has = folder=>stat(join(folder,'manifest.json')).then(found=>found.isFile(),()=>false)

// Unpacking an archive often leaves the package one folder deeper. That folder is used only if it is the only one,
// so choosing a place with many folders never installs something by accident.
async function packageFolder(folder) {
  if (await has(folder)) return folder
  const inside = (await readdir(folder,{withFileTypes:true}).catch(()=>[]))
    .filter(entry=>entry.isDirectory() && !entry.name.startsWith('.') && entry.name!=='__MACOSX')
  if (inside.length===1 && await has(join(folder,inside[0].name))) return join(folder,inside[0].name)
  throw Error(tr('Directorul ales nu conține manifest.json. Alege directorul în care se află acest fișier.'))
}
async function read(path,limit) {
  const found = await lstat(path).catch(error=>{
    if (error.code!=='ENOENT') throw error
  })
  if (!found) return undefined
  if (!found.isFile() || found.size>limit) throw Error(tr('Fișier invalid sau prea mare.'))
  const handle = await open(path,'r')
  try {
    const data = Buffer.alloc(limit+1)
    const {bytesRead} = await handle.read(data)
    if (bytesRead>limit) throw Error(tr('Fișier prea mare.'))
    return data.toString('utf8',0,bytesRead)
  } finally {await handle.close()}
}
// Reads the files of a package from its folder or straight from the archive someone sent. A missing file is undefined.
async function openPackage(chosen) {
  if (await stat(chosen).then(found=>found.isFile(),()=>false)) return openZip(chosen)
  const folder = await packageFolder(chosen)
  return (name,limit)=>read(join(folder,name),limit)
}
module.exports = {openPackage}
