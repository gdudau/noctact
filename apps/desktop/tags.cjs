const { isGuest } = require('./guests.cjs')
const { tr } = require('../../packages/language/translate.mjs')

const isSlot = value=>Number.isInteger(value) && value>=0 && value<8

function prepareTags(db) {
  for (const table of ['tracks','guests']) {
    if (!db.prepare(`PRAGMA table_info(${table})`).all().some(col=>col.name==='tags'))
      db.exec(`ALTER TABLE ${table} ADD COLUMN tags INTEGER`)
  }
  db.exec('CREATE TABLE IF NOT EXISTS tagNames(slot INTEGER PRIMARY KEY CHECK(slot BETWEEN 0 AND 7), name TEXT NOT NULL)')
}

// Each label is one bit, so changing one leaves the others as they are.
function labels(db) {
  function tag(ids,slot,on) {
    if (!isSlot(slot)) throw Error(tr('Etichetă invalidă'))
    const change = on ? 'coalesce(tags,0)|?' : 'coalesce(tags,0)&~?'
    const local = db.prepare(`UPDATE tracks SET tags=${change} WHERE id=?`)
    const remote = db.prepare(`UPDATE guests SET tags=${change} WHERE key=?`)
    db.exec('BEGIN')
    try {
      for (const id of ids.map(String)) (isGuest(id) ? remote : local).run(1<<slot,id)
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
  function nameTag(slot,name) {
    const text = String(name).trim()
    if (!isSlot(slot) || text.length>40) throw Error(tr('Etichetă invalidă'))
    if (text) db.prepare('INSERT OR REPLACE INTO tagNames VALUES(?,?)').run(slot,text)
    else db.prepare('DELETE FROM tagNames WHERE slot=?').run(slot)
  }
  function tagNames() {
    const names = Array(8).fill('')
    for (const {slot,name} of db.prepare('SELECT slot,name FROM tagNames').all()) names[slot] = name
    return names
  }
  return {tag,nameTag,tagNames}
}
module.exports = {prepareTags,labels}
