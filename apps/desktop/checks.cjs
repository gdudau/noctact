const {extname} = require('node:path')
const {doubles} = require('../../packages/library/doubles.mjs')

// Raise it when the check looks for something new.
const version = 1
// Measured on real music: few modern masters pass the first, and no original recording passes the last.
const limits = {clipped:20,silence:5,drop:18}
const lossless = ['flac','wav']

function prepareChecks(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS checks(
    track INTEGER PRIMARY KEY REFERENCES tracks ON DELETE CASCADE, version INTEGER NOT NULL,
    size INTEGER NOT NULL, modified INTEGER NOT NULL, facts TEXT NOT NULL, print BLOB)`)
}

// What the check of the collection found. The numbers are kept, not the verdicts, so a limit can change later.
function checks(db,byId) {
  const same = 'checks.version='+version+' AND checks.size=tracks.size AND checks.modified=tracks.modified'
  const unchecked = ()=>db.prepare(`SELECT CAST(id AS TEXT) id FROM tracks LEFT JOIN checks ON track=id AND ${same}
    WHERE indexed>=1 AND track IS NULL ORDER BY id`).all().map(({id})=>id)
  function checked({id,size,modified},{print,...facts}) {
    const row = byId.get(id)
    if (row?.size!==size || row.modified!==modified) return
    db.prepare('INSERT OR REPLACE INTO checks VALUES(?,?,?,?,?,?)').run(id,version,size,modified,JSON.stringify(facts),
      print ? new Uint8Array(print.buffer,print.byteOffset,print.byteLength) : null)
    return row
  }
  const sound = db.prepare('SELECT print FROM checks WHERE track=?')
  function print(id) {
    const data = sound.get(id)?.print
    return data?.length ? new Uint32Array(data.slice().buffer) : undefined
  }
  function findings() {
    const rows = db.prepare(`SELECT CAST(id AS TEXT) id,path,title,filename,tracks.size,facts FROM tracks JOIN checks ON track=id AND ${same}`)
      .all().map(({facts,path,...row})=>({...row,...JSON.parse(facts),format:extname(path).slice(1).toLowerCase()}))
    const whole = rows.filter(({broken})=>!broken)
    const about = new Map(whole.map(row=>[row.id,row]))
    const pressed = ({format,drop})=>lossless.includes(format) && drop>=limits.drop
    return {
      checked:rows.length,left:unchecked().length,
      broken:rows.filter(({broken})=>broken).map(({id})=>({id})),
      clipped:whole.filter(({clipped})=>clipped>=limits.clipped).sort((a,b)=>b.clipped-a.clipped).map(({id,clipped})=>({id,often:Math.round(clipped)})),
      silent:whole.flatMap(({id,start,middle,middleAt,end})=>[['start',start,0],['middle',middle,middleAt],['end',end,0]]
        .filter(([,seconds])=>seconds>=limits.silence).map(([place,seconds,at])=>({id,place,seconds,at}))),
      cut:whole.filter(pressed).map(({id,cut})=>({id,cut})),
      // The best copy is probably the one with the most data, unless it only looks lossless.
      doubles:doubles(whole.map(({id,title,filename,seconds})=>({id,names:[title,filename].filter(Boolean),seconds})),print)
        .map(group=>group.map(id=>{
          const row = about.get(id), {format,size,seconds} = row
          return {id,format,size,rate:Math.round(size*8/seconds/1000),pressed:pressed(row)}
        }).sort((a,b)=>Number(a.pressed)-Number(b.pressed) || b.rate-a.rate))
    }
  }
  return {unchecked,checked,findings}
}
module.exports = {prepareChecks,checks}
