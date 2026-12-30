const { DatabaseSync, backup } = require('node:sqlite')
const { upkeep } = require('./upkeep.cjs')
const { prepareHeard,heard,forget,version } = require('./heard.cjs')
const { keepsakes } = require('./keepsakes.cjs')
const { history } = require('./history.cjs')
const { playlists } = require('./playlists.cjs')
const { adoption } = require('./adopt.cjs')
const { prepareRating,rating } = require('./rating.cjs')
const { prepareTags,labels } = require('./tags.cjs')
const { prepareGuests,chosen } = require('./guests.cjs')
const { distant } = require('./distant.cjs')
const { prepareChecks,checks } = require('./checks.cjs')
const { basename, dirname, extname, isAbsolute, normalize, sep } = require('node:path')
const { tr } = require('../../packages/language/translate.mjs')

// Raise it when the tables change. The library is copied before the first start with another number.
const schema = 3

function prepare(db) {
  db.exec(`
    PRAGMA foreign_keys=ON;
    PRAGMA journal_mode=WAL;
    PRAGMA busy_timeout=2000;
    CREATE TABLE IF NOT EXISTS tracks(
      id INTEGER PRIMARY KEY AUTOINCREMENT, path TEXT UNIQUE NOT NULL, filename TEXT NOT NULL,
      size INTEGER NOT NULL, modified INTEGER NOT NULL, title TEXT, artist TEXT, album TEXT,
      duration REAL, cover BLOB, indexed INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS cues(
      track INTEGER REFERENCES tracks ON DELETE CASCADE, slot INTEGER CHECK(slot BETWEEN 0 AND 7),
      position REAL CHECK(position>=0), PRIMARY KEY(track,slot));
    CREATE TABLE IF NOT EXISTS playlists(
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE COLLATE NOCASE NOT NULL);
    CREATE TABLE IF NOT EXISTS members(
      list INTEGER REFERENCES playlists ON DELETE CASCADE,
      track INTEGER REFERENCES tracks ON DELETE CASCADE, PRIMARY KEY(list,track));
  `)
  prepareGuests(db)
  prepareChecks(db)
  const columns = new Set(db.prepare('PRAGMA table_info(tracks)').all().map(col=>col.name))
  for (const name of ['userBpm','userOffset','userBar','loudness','peak']) {
    if (!columns.has(name)) db.exec(`ALTER TABLE tracks ADD COLUMN ${name} REAL`)
  }
  if (!columns.has('bpm')) {
    db.exec(`BEGIN;
      ALTER TABLE tracks ADD COLUMN bpm REAL;
      ALTER TABLE tracks ADD COLUMN musicalKey TEXT;
      UPDATE tracks SET indexed=0;
      COMMIT;`)
  }
  // Older versions mixed the tag with the estimate, so metadata is read again once.
  if (!columns.has('measuredBpm')) {
    db.exec(`BEGIN;
      ALTER TABLE tracks ADD COLUMN measuredBpm REAL;
      ALTER TABLE tracks ADD COLUMN tagBpm REAL;
      UPDATE tracks SET indexed=0;
      COMMIT;`)
  }
  prepareRating(db)
  prepareTags(db)
  prepareHeard(db)
  if (!columns.has('userKey')) db.exec('ALTER TABLE tracks ADD COLUMN userKey TEXT')
  // Tracks without a key in their tags are listened to once.
  if (!columns.has('measuredKey')) {
    db.exec(`BEGIN;
      ALTER TABLE tracks ADD COLUMN measuredKey TEXT;
      UPDATE tracks SET indexed=0 WHERE musicalKey IS NULL;
      COMMIT;`)
  }
  db.exec('PRAGMA user_version='+schema)
}

function catalog(filename) {
  const db = new DatabaseSync(filename)
  try {
    prepare(db)
  } catch (error) {
    db.close()
    throw error
  }
  db.function('folderOf',path=>dirname(path).split(sep).join('/'))
  const select = `SELECT CAST(id AS TEXT) id,filename,coalesce(nullif(title,''),filename) name,
    folderOf(path) folder,coalesce(userBpm,measuredBpm,bpm) bpm,userBpm,userOffset,userBar,tagBpm,loudness,peak,
    coalesce(userKey,musicalKey,measuredKey) musicalKey,userKey,rating,tags,
    coalesce(userEnergy,energy) energy,userEnergy,energy autoEnergy,coalesce(musicalKey,measuredKey) autoKey,musicalKey IS NULL AND measuredKey IS NOT NULL AS heard,artist,album,duration,size,modified,indexed,cover IS NOT NULL AS cover FROM tracks`
  const add = db.prepare(`INSERT INTO tracks(path,filename,size,modified) VALUES (?,?,?,?)
    ON CONFLICT(path) DO UPDATE SET size=excluded.size,modified=excluded.modified,
      indexed=0,bpm=NULL,measuredBpm=NULL,tagBpm=NULL,loudness=NULL,peak=NULL,musicalKey=NULL,measuredKey=NULL,cover=NULL,title=NULL,artist=NULL,album=NULL,duration=NULL,${forget}
    WHERE size<>excluded.size OR modified<>excluded.modified`)
  const byPath = db.prepare(select+' WHERE path=?')
  const byId = db.prepare(select+' WHERE id=?')
  function insert(entries) {
    const rows = []
    db.exec('BEGIN')
    try {
      for (const {path,size,modified} of entries) {
        if (!isAbsolute(path) || !/\.(mp3|wav|flac|ogg|m4a|aac|opus|oga|webm)$/i.test(path)) continue
        const key = normalize(path)
        add.run(key,basename(key,extname(key)),size,modified)
        rows.push(byPath.get(key))
      }
      db.exec('COMMIT')
      return rows
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
  function cue(id,slot,time) {
    if (!Number.isInteger(slot) || slot<0 || slot>7) throw Error(tr('Slot invalid'))
    if (time===null) db.prepare('DELETE FROM cues WHERE track=? AND slot=?').run(id,slot)
    else if (Number.isFinite(time)) db.prepare('INSERT OR REPLACE INTO cues VALUES(?,?,?)').run(id,slot,time)
  }
  const steady = bpm=>{if (!(bpm>=20 && bpm<=400)) throw Error(tr('Tempo invalid'))}
  // The deck measures the whole track. A grid chosen by the user stays first. Null means that no beat was found,
  // so an earlier guess goes too. A tag stays.
  function tempo(id,bpm) {
    if (bpm===null) return void db.prepare(`UPDATE tracks SET measuredBpm=NULL,bpm=CASE WHEN tagBpm IS NULL THEN NULL ELSE bpm END WHERE id=?`).run(id)
    steady(bpm)
    db.prepare('UPDATE tracks SET measuredBpm=? WHERE id=?').run(bpm,id)
  }
  // Without an offset the user chose only the tempo. Null returns to the detected grid.
  function grid(id,bpm,offset=null,bar=null) {
    if (bpm!==null) steady(bpm)
    if (offset!==null && !(bpm && offset>=0 && offset<=60/bpm)) throw Error(tr('Grilă invalidă'))
    // The first beat of a bar lies within the first four beats.
    if (bar!==null && !(offset!==null && bar>=0 && bar<=240/bpm)) throw Error(tr('Grilă invalidă'))
    db.prepare('UPDATE tracks SET userBpm=?,userOffset=?,userBar=? WHERE id=?').run(bpm,offset,bar,id)
    return byId.get(id)
  }
  function level(id,{loudness,peak}) {
    db.prepare('UPDATE tracks SET loudness=?,peak=? WHERE id=?').run(loudness,peak,id)
  }
  // The deck hears the whole track, so its answer replaces the one from the import. A tag stays first.
  function key(id,value) {
    db.prepare('UPDATE tracks SET measuredKey=? WHERE id=?').run(value,id)
  }
  // Null returns to the tag or to what was heard.
  function chooseKey(id,value) {
    db.prepare('UPDATE tracks SET userKey=? WHERE id=?').run(chosen(value),id)
  }
  function update(row,meta) {
    const result = db.prepare(`UPDATE tracks SET indexed=1,title=?,artist=?,album=?,duration=?,cover=?,bpm=?,tagBpm=?,musicalKey=?,
      measuredKey=coalesce(measuredKey,?),energy=coalesce(?,energy),listened=max(coalesce(listened,0),?)
      WHERE id=? AND size=? AND modified=?`).run(meta.title,meta.artist,meta.album,meta.duration,
      meta.cover,meta.bpm??null,meta.tagBpm??null,meta.musicalKey??null,meta.measuredKey??null,meta.energy??null,meta.heard ? version : 0,row.id,row.size,row.modified)
    if (result.changes) return byId.get(row.id)
  }
  function check() {
    const [row] = db.prepare('PRAGMA quick_check(1)').all()
    if (row.quick_check!=='ok') throw Object.assign(Error(tr('Bază de date deteriorată')),{errcode:11})
  }
  const {lists,...members} = playlists(db)
  const store = rating(db)
  const far = distant(db)
  const {tag,nameTag,tagNames} = labels(db)
  return {
    ...upkeep(db,byId),...heard(db,byId),...adoption(db,byId),...members,...history(db),...keepsakes(db),...checks(db,byId),...far,
    measure(key,facts,guest) {
      if (guest) far.learn({...guest,key},facts)
      return members.measure(key,facts)
    },
    guestKey(key,value) {
      far.chooseDistant(key,chosen(value))
      return members.guestKey(key,value)
    },
    rate(ids,value) {
      store(ids,value)
      return lists()
    },
    tag(ids,slot,on) {
      tag(ids,slot,on)
      return lists()
    },
    nameTag, check, backup:path=>backup(db,path),
    stats:()=>db.prepare(`SELECT count(*) tracks,count(duration) timed,
      coalesce(sum(duration),0) seconds,(SELECT count(*) FROM playlists) playlists,
      (SELECT count(*) FROM cues) cues FROM tracks`).get(),
    // For extensions: no paths and no file names of the disk.
    tracks:()=>db.prepare(`SELECT CAST(id AS TEXT) id,coalesce(nullif(title,''),filename) title,artist,album,
      coalesce(userBpm,measuredBpm,bpm) bpm,coalesce(userKey,musicalKey,measuredKey) key,duration FROM tracks ORDER BY id`).all(),
    insert, cue, tempo, grid, level, key, chooseKey, update, close:()=>{if (db.isOpen) db.close()},
    snapshot:()=>({tracks:db.prepare(select+' ORDER BY tracks.id').all(),lists:lists(),tagNames:tagNames(),
      cues:db.prepare('SELECT CAST(track AS TEXT) id,slot,position FROM cues').all()}),
    row:id=>byId.get(id),
    path:id=>db.prepare('SELECT path FROM tracks WHERE id=?').get(id)?.path,
    cover:id=>db.prepare('SELECT cover FROM tracks WHERE id=?').get(id)?.cover
  }
}
module.exports = {catalog,schema}
