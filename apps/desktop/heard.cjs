const { tr } = require('../../packages/language/translate.mjs')

// Raise it when the background analysis learns something new. Tracks heard by an older one are heard again.
const version = 1
const forget = 'energy=NULL,listened=0'

function prepareHeard(db) {
  const columns = new Set(db.prepare('PRAGMA table_info(tracks)').all().map(col=>col.name))
  if (!columns.has('energy')) db.exec('ALTER TABLE tracks ADD COLUMN energy REAL')
  if (!columns.has('userEnergy')) db.exec('ALTER TABLE tracks ADD COLUMN userEnergy INTEGER')
  if (!columns.has('listened')) db.exec('ALTER TABLE tracks ADD COLUMN listened INTEGER DEFAULT 0')
}

// What was found by listening to a part of each track, away from the decks.
function heard(db,byId) {
  // The names are read first. A changed file returns to the beginning.
  const unheard = ()=>db.prepare('SELECT CAST(id AS TEXT) id FROM tracks WHERE indexed>=1 AND coalesce(listened,0)<? ORDER BY id')
    .all(version).map(({id})=>id)
  // Without a tag, the older estimate of the tempo gives way, even to nothing: some music has no beat.
  // The tempo measured on a deck and the tags are kept elsewhere and stay first.
  function hear({id,size,modified},{bpm,key,energy=null}) {
    const {changes} = db.prepare(`UPDATE tracks SET listened=?,energy=?,bpm=CASE WHEN tagBpm IS NULL THEN ? ELSE bpm END,
      measuredKey=coalesce(measuredKey,?) WHERE id=? AND size=? AND modified=? AND indexed>=1`)
      .run(version,energy,bpm,key,id,size,modified)
    if (changes) return byId.get(id)
  }
  // Null returns to the estimate.
  function chooseEnergy(id,value) {
    if (value!==null && !(Number.isInteger(value) && value>=1 && value<=10)) throw Error(tr('Energie invalidă'))
    db.prepare('UPDATE tracks SET userEnergy=? WHERE id=?').run(value,id)
  }
  return {unheard,heard:hear,chooseEnergy}
}
module.exports = {prepareHeard,heard,forget,version}
