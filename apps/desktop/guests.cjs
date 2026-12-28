const { tr } = require('../../packages/language/translate.mjs')
const { camelot } = require('../../packages/audio/harmony.mjs')

// Tracks of connections that belong to a local playlist. Their stable key is kept together with what the list shows,
// so the playlist stays readable while the server is off or after the track is gone.
function prepareGuests(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS guests(
    id INTEGER PRIMARY KEY AUTOINCREMENT, key TEXT UNIQUE NOT NULL, source TEXT NOT NULL, name TEXT NOT NULL,
    artist TEXT, album TEXT, duration REAL, bpm REAL, musicalKey TEXT)`)
  if (!db.prepare('PRAGMA table_info(guests)').all().some(col=>col.name==='userKey'))
    db.exec('ALTER TABLE guests ADD COLUMN userKey TEXT')
  if (!db.prepare('PRAGMA table_info(members)').all().some(col=>col.name==='guest'))
    db.exec('ALTER TABLE members ADD COLUMN guest INTEGER REFERENCES guests ON DELETE CASCADE')
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS guestMembers ON members(list,guest) WHERE guest IS NOT NULL')
  // Removing a track looks for its playlists. Without this, every removal would read all members.
  db.exec('CREATE INDEX IF NOT EXISTS memberTracks ON members(track)')
}

const identity = /^[0-9a-f]{64}:audio:[\w.-]{1,128}$/
const place = /^[a-z][a-z0-9-]{1,39}(?:\.n\d{1,2})?$/
const isGuest = id=>identity.test(id)
const text = (value,max=300)=>typeof value==='string' && value ? value.slice(0,max) : null
const amount = (value,max)=>Number.isFinite(value) && value>0 && value<max ? value : null

// A key set by hand, always kept as a Camelot position.
function chosen(value) {
  if (value===null) return null
  const place = camelot(value)
  if (!place) throw Error(tr('Tonalitate invalidă'))
  return place.n+(place.minor?'A':'B')
}

function guests(db) {
  // What is known now replaces what was saved, except for measurements that are missing now.
  const save = db.prepare(`INSERT INTO guests(key,source,name,artist,album,duration,bpm,musicalKey,userKey,rating,tags) VALUES(?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(key) DO UPDATE SET source=excluded.source,name=excluded.name,artist=excluded.artist,album=excluded.album,
      duration=excluded.duration,bpm=coalesce(excluded.bpm,bpm),musicalKey=coalesce(excluded.musicalKey,musicalKey),
      userKey=coalesce(excluded.userKey,userKey),rating=coalesce(excluded.rating,rating),tags=coalesce(excluded.tags,tags)`)
  const find = db.prepare('SELECT id FROM guests WHERE key=?')
  function keep(items=[]) {
    for (const {key,source,name,artist,album,duration,bpm,musicalKey,userKey=null,rating=null,tags=null} of items) {
      if (!isGuest(key) || !place.test(source)) throw Error(tr('Piesă invalidă'))
      save.run(key,source,text(name)??tr('Fără titlu'),text(artist),text(album),
        amount(duration,1e6),amount(bpm,1000),text(musicalKey,24),chosen(userKey),
        Number.isInteger(rating) && rating>=1 && rating<=5 ? rating : null,
        Number.isInteger(tags) && tags>=0 && tags<256 ? tags : null)
    }
  }
  function row(key) {
    const found = find.get(key)
    if (!found) throw Error(tr('Piesă invalidă'))
    return found.id
  }
  const sweep = ()=>db.exec('DELETE FROM guests WHERE id NOT IN (SELECT guest FROM members WHERE guest IS NOT NULL)')
  // Only for tracks that are already in a playlist.
  function measure(key,{bpm,musicalKey}) {
    db.prepare('UPDATE guests SET bpm=coalesce(?,bpm),musicalKey=coalesce(?,musicalKey) WHERE key=?')
      .run(amount(bpm,1000),text(musicalKey,24),String(key))
  }
  const choose = (key,value)=>db.prepare('UPDATE guests SET userKey=? WHERE key=?').run(chosen(value),String(key))
  return {keep,row,sweep,measure,choose}
}
module.exports = {prepareGuests,guests,isGuest,chosen}
