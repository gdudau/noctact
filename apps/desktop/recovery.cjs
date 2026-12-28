const {copyFileSync,existsSync,renameSync,rmSync,statSync} = require('node:fs')
const {DatabaseSync} = require('node:sqlite')
const {catalog,schema} = require('./catalog.cjs')

const day = 24*60*60*1000
const backupPath = file=>file.replace(/\.sqlite$/,'.backup.sqlite')
// The copy before the last one. A mistake noticed a day later may be in the newest copy too.
const olderPath = file=>file.replace(/\.sqlite$/,'.backup-2.sqlite')
const beforePath = file=>file.replace(/\.sqlite$/,'.before-update.sqlite')
// SQLITE_CORRUPT and SQLITE_NOTADB. Locks and access errors must not replace the library.
const damaged = error=>[11,26].includes(error.errcode & 255)

// One copy of the library as the previous version left it. A failed copy does not stop the start.
function keepBefore(file) {
  if (!existsSync(file)) return
  const partial = beforePath(file)+'.tmp'
  let db
  try {
    db = new DatabaseSync(file)
    const {user_version:version} = db.prepare('PRAGMA user_version').get()
    if (version>=schema || !db.prepare("SELECT 1 FROM sqlite_master WHERE name='tracks'").get()) return
    rmSync(partial,{force:true})
    db.prepare('VACUUM INTO ?').run(partial)
    renameSync(partial,beforePath(file))
  } catch { /* A damaged or locked library is reported when it is opened. */ }
  finally {db?.close()}
}

function open(file) {
  keepBefore(file)
  const db = catalog(file)
  try {
    db.check()
    return db
  } catch (error) {
    db.close()
    throw error
  }
}

function setAside(file,label) {
  const target = file.replace(/\.sqlite$/,'.'+label+'-'+Date.now()+'.sqlite')
  for (const suffix of ['','-wal','-shm']) {
    if (existsSync(file+suffix)) renameSync(file+suffix,target+suffix)
  }
}

// ask receives the backup date, or null, and answers restore, new or quit.
function openLibrary(file,ask) {
  const copies = [backupPath(file),olderPath(file)]
  const used = new Set()
  while (true) {
    try {
      return open(file)
    } catch (error) {
      if (!damaged(error)) throw error
      const copy = copies.find(path=>!used.has(path) && existsSync(path))
      const saved = copy ? statSync(copy).mtime : null
      const choice = ask(saved)
      if (choice==='restore' && saved) {
        setAside(file,'defect')
        copyFileSync(copy,file)
        used.add(copy)
      } else if (choice==='new') {
        setAside(file,'defect')
        copies.forEach(path=>setAside(path,'vechi'))
      } else return
    }
  }
}

async function saveBackup(db,file) {
  const backup = backupPath(file)
  const {tracks,playlists} = db.stats()
  if (!tracks && !playlists) return false
  if (existsSync(backup) && Date.now()-statSync(backup).mtimeMs<day) return false
  const partial = backup+'.tmp'
  rmSync(partial,{force:true})
  await db.backup(partial)
  if (existsSync(backup)) renameSync(backup,olderPath(file))
  renameSync(partial,backup)
  return true
}
module.exports = {openLibrary,saveBackup,backupPath,olderPath,beforePath}
