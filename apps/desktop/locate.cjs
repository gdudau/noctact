const {stat} = require('node:fs/promises')
const {sep} = require('node:path')

const parallel = 32

// Reads every path without blocking the window, a few at a time.
async function missing(db) {
  const files = db.files()
  const lost = []
  let next = 0
  async function work() {
    while (next<files.length) {
      const file = files[next++]
      try {
        if (!(await stat(file.path)).isFile()) lost.push(file)
      } catch {lost.push(file)}
    }
  }
  await Promise.all(Array.from({length:parallel},work))
  return lost
}

// The part of both paths that differs: /a/Music/House/x.flac and /b/House/x.flac give /a/Music and /b.
function roots(before,after) {
  const [old,now] = [before,after].map(path=>path.split(sep))
  while (old.length && now.length && old.at(-1)===now.at(-1)) {
    old.pop()
    now.pop()
  }
  return [old.join(sep),now.join(sep)]
}

// After one file is found, others moved together with it are found as well, if their size matches.
async function locate(db,id,path) {
  const lost = await missing(db)
  const before = db.path(id)
  if (!before) throw Object.assign(Error('INVALID'),{code:'INVALID'})
  const rows = [db.relocate(id,path,await info(path))]
  const [old,now] = roots(before,path)
  if (old===now) return rows
  for (const file of lost) {
    if (file.id===String(id) || !file.path.startsWith(old+sep)) continue
    const target = now+file.path.slice(old.length)
    try {
      const found = await info(target)
      if (found.size===file.size) rows.push(db.relocate(file.id,target,found))
    } catch { /* This one was not moved to the same place. */ }
  }
  return rows
}
async function info(path) {
  const found = await stat(path)
  if (!found.isFile()) throw Object.assign(Error('INVALID'),{code:'INVALID'})
  return {size:found.size,modified:Math.floor(found.mtimeMs)}
}
module.exports = {missing,locate,roots,info}
