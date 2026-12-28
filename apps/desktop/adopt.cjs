const { chosen } = require('./guests.cjs')

// Takes over what another program knew about the tracks. Whatever was already chosen here stays.
function adoption(db,byId) {
  const grid = db.prepare('UPDATE tracks SET userBpm=?,userOffset=?,userBar=? WHERE id=? AND userBpm IS NULL')
  const facts = db.prepare('UPDATE tracks SET rating=coalesce(rating,?),tags=coalesce(nullif(tags,0),?),userKey=coalesce(userKey,?) WHERE id=?')
  const marked = db.prepare('SELECT 1 FROM cues WHERE track=? LIMIT 1')
  const mark = db.prepare('INSERT OR REPLACE INTO cues VALUES(?,?,?)')
  function adopt(items) {
    db.exec('BEGIN')
    try {
      for (const {id,grid:beat,rating,tags,key,cues} of items) {
        if (beat) grid.run(beat.bpm,beat.offset,beat.bar??null,id)
        facts.run(rating,tags,chosen(key),id)
        if (cues.length && !marked.get(id)) for (const [slot,time] of cues) mark.run(id,slot,time)
      }
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
    return [...new Set(items.map(({id})=>id))].map(id=>byId.get(id))
  }
  // Everything another program may take from here. Without a list of tracks, the whole library.
  function hand(ids) {
    const wanted = ids && new Set(ids)
    const chosen = ({id})=>!wanted || wanted.has(id)
    return {
      tracks:db.prepare(`SELECT CAST(id AS TEXT) id,path,coalesce(nullif(title,''),filename) title,artist,album,duration,size,
        coalesce(userBpm,measuredBpm,bpm) bpm,userBpm,userOffset,userBar,coalesce(userKey,musicalKey,measuredKey) key,rating,tags
        FROM tracks ORDER BY id`).all().filter(chosen),
      cues:db.prepare('SELECT CAST(track AS TEXT) id,slot,position FROM cues ORDER BY track,slot').all().filter(chosen)
    }
  }
  return {adopt,hand}
}
module.exports = {adoption}
