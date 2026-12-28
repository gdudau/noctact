// What the page keeps for itself, such as notes and key profiles, is copied here,
// so it enters the backup of the library and returns with it.
const valid = key=>typeof key==='string' && key.startsWith('deckforge.') && key.length<=2000
const largest = 1024*1024

function keepsakes(db) {
  db.exec('CREATE TABLE IF NOT EXISTS keepsakes(key TEXT PRIMARY KEY,value TEXT NOT NULL)')
  return {
    kept:()=>Object.fromEntries(db.prepare('SELECT key,value FROM keepsakes').all().map(({key,value})=>[key,value])),
    keep(changes) {
      const put = db.prepare('INSERT OR REPLACE INTO keepsakes VALUES(?,?)')
      const drop = db.prepare('DELETE FROM keepsakes WHERE key=?')
      db.exec('BEGIN')
      try {
        for (const [key,value] of Object.entries(changes)) {
          if (!valid(key)) continue
          if (value===null) drop.run(key)
          else if (typeof value==='string' && value.length<=largest) put.run(key,value)
        }
        db.exec('COMMIT')
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    }
  }
}
module.exports = {keepsakes}
