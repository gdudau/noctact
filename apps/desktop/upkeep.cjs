const {basename,extname,isAbsolute,normalize} = require('node:path')
const {forget} = require('./heard.cjs')

const formats = ['mp3','wav','flac','ogg','m4a','aac','opus','oga','webm']
const fail = code=>{throw Object.assign(Error(code),{code})}

// Changes to existing library rows. Audio files on disk are never touched.
function upkeep(db,byId) {
  const files = ()=>db.prepare('SELECT CAST(id AS TEXT) id,path,size,modified FROM tracks').all()
  function remove(ids) {
    const drop = db.prepare('DELETE FROM tracks WHERE id=?')
    db.exec('BEGIN')
    try {
      for (const id of ids) drop.run(id)
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
  // The track keeps its cues, grid and playlists. A different size means other content, so metadata is read again.
  function relocate(id,path,{size,modified}) {
    const row = db.prepare('SELECT size FROM tracks WHERE id=?').get(id)
    const key = normalize(path)
    if (!row || !isAbsolute(key) || !formats.includes(extname(key).slice(1).toLowerCase())) fail('INVALID')
    if (db.prepare('SELECT 1 FROM tracks WHERE path=? AND id<>?').get(key,id)) fail('DUPLICATE')
    db.prepare('UPDATE tracks SET path=?,filename=?,size=?,modified=? WHERE id=?')
      .run(key,basename(key,extname(key)),size,Math.trunc(modified),id)
    if (row.size!==size) db.prepare(`UPDATE tracks SET indexed=0,bpm=NULL,measuredBpm=NULL,tagBpm=NULL,
      loudness=NULL,peak=NULL,musicalKey=NULL,measuredKey=NULL,cover=NULL,title=NULL,artist=NULL,album=NULL,duration=NULL,${forget} WHERE id=?`).run(id)
    return byId.get(id)
  }
  // Tags read later than the names. What was measured stays under them.
  function retag({id,size,modified},{bpm,musicalKey}) {
    const {changes} = db.prepare(`UPDATE tracks SET tagBpm=?,bpm=coalesce(?,bpm),musicalKey=coalesce(?,musicalKey)
      WHERE id=? AND size=? AND modified=?`).run(bpm,bpm,musicalKey,id,size,modified)
    if (changes) return byId.get(id)
  }
  return {files,remove,relocate,retag}
}
module.exports = {upkeep,formats}
