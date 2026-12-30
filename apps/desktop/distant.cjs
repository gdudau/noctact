const {isGuest} = require('./guests.cjs')

// Raise it when the background analysis learns something new.
const version = 1
const amount = (value,max)=>Number.isFinite(value) && value>0 && value<max ? value : null
const text = value=>typeof value==='string' && value ? value.slice(0,300) : null

// What was learned about the tracks of the servers, whether they belong to a playlist or not. A server tells
// neither the tempo nor the key, so without this the whole catalog could not be searched by them.
function distant(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS distant(
    key TEXT PRIMARY KEY, source TEXT NOT NULL, name TEXT NOT NULL, artist TEXT, album TEXT, duration REAL,
    bpm REAL, musicalKey TEXT, userKey TEXT, energy REAL, listened INTEGER DEFAULT 0) WITHOUT ROWID`)
  const save = db.prepare(`INSERT INTO distant(key,source,name,artist,album,duration,bpm,musicalKey,energy,listened)
    VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(key) DO UPDATE SET source=excluded.source,name=excluded.name,
    artist=excluded.artist,album=excluded.album,duration=excluded.duration,bpm=coalesce(excluded.bpm,bpm),
    musicalKey=coalesce(excluded.musicalKey,musicalKey),energy=coalesce(excluded.energy,energy),
    listened=max(listened,excluded.listened)`)
  const fields = 'key,source,name,artist,album,duration,bpm,musicalKey,userKey,energy'
  const read = db.prepare(`SELECT ${fields} FROM distant WHERE key=?`)
  // The deck hears the whole track. The survey hears a part, so it never replaces what the deck found.
  function learn({key,source,name,artist,album,duration},{bpm,musicalKey,energy},surveyed=false) {
    if (!isGuest(key) || typeof source!=='string') return
    const old = surveyed ? read.get(key) : undefined
    save.run(key,source,text(name)??'',text(artist),text(album),amount(duration,1e6),old?.bpm??amount(bpm,1000),
      old?.musicalKey??(text(musicalKey)?.slice(0,24)??null),amount(energy,11),surveyed ? version : 0)
    return read.get(key)
  }
  const within = scope=>[String(scope)+':',String(scope)+';']
  return {
    learn,
    distant:scope=>db.prepare(`SELECT ${fields} FROM distant WHERE key>? AND key<?`).all(...within(scope)),
    surveyed:scope=>db.prepare('SELECT key FROM distant WHERE key>? AND key<? AND listened>=?')
      .all(...within(scope),version).map(({key})=>key),
    chooseDistant:(key,value)=>db.prepare('UPDATE distant SET userKey=? WHERE key=?').run(value,String(key))
  }
}
module.exports = {distant}
