const { tr } = require('../../packages/language/translate.mjs')
const { isGuest } = require('./guests.cjs')

const pause = 4*60*60*1000
const hour = 60*60*1000
const most = 5000
const text = value=>typeof value==='string' && value ? value.slice(0,300) : null

// What was played, with the names of that moment, so the history outlives the library and the servers.
// Plays without a long pause between them form a set. last closes a set by hand.
function history(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS plays(
    id INTEGER PRIMARY KEY AUTOINCREMENT, part INTEGER NOT NULL, played INTEGER NOT NULL, last INTEGER DEFAULT 0,
    key TEXT NOT NULL, source TEXT, name TEXT NOT NULL, artist TEXT, album TEXT, duration REAL)`)
  if (!db.prepare('PRAGMA table_info(plays)').all().some(col=>col.name==='chosen')) db.exec('ALTER TABLE plays ADD COLUMN chosen TEXT')
  const newest = db.prepare('SELECT id,part,played,last FROM plays ORDER BY id DESC LIMIT 1')
  const follows = (row,now)=>!!row && !row.last && now-row.played<pause
  function read(now=Date.now()) {
    const row = newest.get()
    return {plays:db.prepare('SELECT id,part,played,key,source,name,artist,album,duration,chosen FROM plays ORDER BY id DESC LIMIT ?').all(most),
      current:follows(row,now) ? row.part : null}
  }
  function played({key,source=null,name,artist,album,duration,chosen=null,at},now=Date.now()) {
    if (typeof key!=='string' || !(source ? isGuest(key) : /^\d+$/.test(key))) throw Error(tr('Piesă invalidă'))
    // The page tells when the track began. A wrong clock there must not move it far away.
    const time = at<=now && at>now-hour ? Math.trunc(at) : now
    const row = newest.get()
    db.prepare('INSERT INTO plays(part,played,key,source,name,artist,album,duration,chosen) VALUES(?,?,?,?,?,?,?,?,?)')
      .run(follows(row,time) ? row.part : (row?.part??0)+1,time,key,text(source),text(name)??tr('Fără titlu'),text(artist),text(album),
        Number.isFinite(duration) && duration>0 ? duration : null,
        typeof chosen==='string' && chosen.length<1000 ? chosen : null)
    return read(now)
  }
  // Without a number, all sets are deleted.
  function editHistory(action,part=null) {
    if (action==='close') db.prepare('UPDATE plays SET last=1 WHERE id=(SELECT max(id) FROM plays)').run()
    else if (action==='delete' && part===null) db.exec('DELETE FROM plays')
    else if (action==='delete') db.prepare('DELETE FROM plays WHERE part=?').run(part)
    return read()
  }
  return {history:read,played,editHistory}
}
module.exports = {history}
