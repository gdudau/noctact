const { isGuest } = require('./guests.cjs')
const { tr } = require('../../packages/language/translate.mjs')

const isRating = value=>value===null || Number.isInteger(value) && value>=1 && value<=5

function prepareRating(db) {
  for (const table of ['tracks','guests']) {
    if (!db.prepare(`PRAGMA table_info(${table})`).all().some(col=>col.name==='rating'))
      db.exec(`ALTER TABLE ${table} ADD COLUMN rating INTEGER`)
  }
}

// One rating for several tracks. A track of a server that is in no playlist has no row, so nothing is kept.
function rating(db) {
  return function rate(ids,value) {
    if (!isRating(value)) throw Error(tr('Rating invalid'))
    const local = db.prepare('UPDATE tracks SET rating=? WHERE id=?')
    const remote = db.prepare('UPDATE guests SET rating=? WHERE key=?')
    db.exec('BEGIN')
    try {
      for (const id of ids.map(String)) (isGuest(id) ? remote : local).run(value,id)
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
}
module.exports = {prepareRating,rating,isRating}
