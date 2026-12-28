const { tr } = require('../../packages/language/translate.mjs')
const { guests,isGuest } = require('./guests.cjs')
const { readRules } = require('../../packages/library/rules.mjs')

// Membership follows insertion order, so a new order is written by inserting the members again.
// A member is a track of the library, named by its number, or a track of a connection, named by its stable key.
function playlists(db) {
  // A smart playlist keeps only its rules. The page finds the tracks.
  if (!db.prepare('PRAGMA table_info(playlists)').all().some(col=>col.name==='rules'))
    db.exec('ALTER TABLE playlists ADD COLUMN rules TEXT')
  const visitors = guests(db)
  const names = 'SELECT list,coalesce(CAST(track AS TEXT),guests.key) id FROM members LEFT JOIN guests ON guests.id=guest'
  // Damaged rules still mark the playlist as smart, but select nothing until they are edited.
  function stored(text) {
    if (text===null) return null
    try {return readRules(JSON.parse(text))??{all:true,items:[]}}
    catch {return {all:true,items:[]}}
  }
  function written(rules) {
    const clean = readRules(rules)
    if (!clean) throw Error(tr('Reguli invalide'))
    return JSON.stringify(clean)
  }
  const ordinary = id=>{
    if (db.prepare('SELECT 1 FROM playlists WHERE id=? AND rules IS NOT NULL').get(id)) throw Error(tr('Playlistul inteligent se schimbă doar prin reguli'))
  }
  function lists() {
    const rows = db.prepare('SELECT id,name,rules FROM playlists ORDER BY id').all()
    const result = new Map(rows.map(row=>[row.id,{...row,rules:stored(row.rules),tracks:[],guests:[]}]))
    for (const {list,id} of db.prepare(names+' ORDER BY members.rowid').all()) result.get(list).tracks.push(id)
    for (const {list,...guest} of db.prepare(`SELECT list,key,source,name,artist,album,duration,bpm,musicalKey,userKey,rating,tags
      FROM members JOIN guests ON guests.id=guest ORDER BY members.rowid`).all()) result.get(list).guests.push(guest)
    return [...result.values()]
  }
  function whole(action) {
    db.exec('BEGIN')
    try {
      const result = action()
      db.exec('COMMIT')
      return result
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
  function label(name) {
    const text = String(name).trim()
    if (!text || text.length>80) throw Error(tr('Nume invalid'))
    return text
  }
  function add(id,tracks) {
    const local = db.prepare('INSERT OR IGNORE INTO members(list,track) VALUES(?,?)')
    const remote = db.prepare('INSERT OR IGNORE INTO members(list,guest) VALUES(?,?)')
    for (const track of tracks) {
      if (isGuest(track)) remote.run(id,visitors.row(track))
      else local.run(id,track)
    }
  }
  function create(name,tracks) {
    const {lastInsertRowid} = db.prepare('INSERT INTO playlists(name) VALUES(?)').run(label(name))
    add(lastInsertRowid,tracks)
    return Number(lastInsertRowid)
  }
  function order(id,tracks) {
    const members = db.prepare(names+' WHERE list=?').all(id).map(row=>row.id)
    const wanted = new Set(tracks.map(String))
    if (wanted.size!==members.length || tracks.length!==members.length || !members.every(track=>wanted.has(track)))
      throw Error(tr('Ordine invalidă'))
    db.prepare('DELETE FROM members WHERE list=?').run(id)
    add(id,tracks)
  }
  function change({action,id,name,track,tracks=track===undefined?[]:[track],guests,rules}) {
    whole(()=>{
      visitors.keep(guests)
      if (['add','order','remove'].includes(action)) ordinary(id)
      if (action==='create') {
        const list = create(name,rules ? [] : tracks)
        if (rules) db.prepare('UPDATE playlists SET rules=? WHERE id=?').run(written(rules),list)
      } else if (action==='rules') db.prepare('UPDATE playlists SET name=?,rules=? WHERE id=? AND rules IS NOT NULL').run(label(name),written(rules),id)
      else if (action==='rename') db.prepare('UPDATE playlists SET name=? WHERE id=?').run(label(name),id)
      else if (action==='delete') db.prepare('DELETE FROM playlists WHERE id=?').run(id)
      else if (action==='add') add(id,tracks)
      else if (action==='order') order(id,tracks)
      else if (action==='remove') {
        const local = db.prepare('DELETE FROM members WHERE list=? AND track=?')
        const remote = db.prepare('DELETE FROM members WHERE list=? AND guest=(SELECT id FROM guests WHERE key=?)')
        for (const item of tracks) (isGuest(item) ? remote : local).run(id,item)
      }
      visitors.sweep()
    })
    return lists()
  }
  // An imported playlist keeps its own name and never replaces another one.
  function collect(name,tracks) {
    const base = String(name).trim().slice(0,72)||tr('Playlist')
    const taken = db.prepare('SELECT 1 FROM playlists WHERE name=?')
    let free = base
    for (let i=2;taken.get(free);i++) free = base+' ('+i+')'
    return {name:free,id:whole(()=>create(free,tracks))}
  }
  function entries(id) {
    const list = db.prepare('SELECT name FROM playlists WHERE id=?').get(id)
    const {away} = db.prepare('SELECT count(guest) away FROM members WHERE list=?').get(id)
    return list && {name:list.name,away,tracks:db.prepare(`SELECT path,coalesce(nullif(title,''),filename) title,artist,duration
      FROM members JOIN tracks ON tracks.id=members.track WHERE list=? ORDER BY members.rowid`).all(id)}
  }
  function measure(key,facts) {
    visitors.measure(key,facts)
    return lists()
  }
  function guestKey(key,value) {
    visitors.choose(key,value)
    return lists()
  }
  return {lists,change,collect,entries,measure,guestKey}
}
module.exports = {playlists}
