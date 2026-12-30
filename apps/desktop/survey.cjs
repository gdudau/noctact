// While music plays, the analysis works a quarter of the time.
const ease = 3
const often = 1500
const step = 100
// So many refused tracks in a row mean that the server is gone, not that the files are bad.
const patience = 5

// Listens to the catalogs of the connected servers, one track at a time. What was heard is kept, so it can stop anywhere.
function createSurvey({accounts,list,hear,db,send,wait=time=>new Promise(done=>setTimeout(done,time))}) {
  let wanted = false, running = false, again = false, playing = false
  async function walk({id,scope}) {
    const known = new Set(db.surveyed(scope))
    let found = [], last = 0, total = 0, refused = 0
    const tell = active=>{
      send({scope,rows:found,done:known.size,total,active})
      found = []
      last = Date.now()
    }
    try {
      for (let offset=0;wanted && (!offset || offset<total);offset+=step) {
        const page = await list(id,offset)
        total = page.total
        if (!page.tracks.length) break
        for (const track of page.tracks) {
          if (!wanted) return
          if (known.has(track.noteKey)) continue
          if (Date.now()-last>often) tell(true)
          const began = Date.now()
          let facts = {}
          try {
            facts = await hear(id,track)
            refused = 0
          } catch (error) {
            if (!wanted || error.code==='SERVER' && ++refused>=patience) return
            if (error.code==='SERVER') continue
            // A file that cannot be decoded is not tried at every start.
          }
          if (!wanted) return
          const row = db.learn({...track,key:track.noteKey,source:id},{bpm:facts.bpm,musicalKey:facts.key,energy:facts.energy},true)
          known.add(track.noteKey)
          if (row) found.push(row)
          if (playing) await wait((Date.now()-began)*ease)
        }
      }
    } catch { /* The server left. The next connection starts again. */ }
    finally {if (wanted) tell(false)}
  }
  async function start() {
    wanted = true
    if (running) return void (again = true)
    running = true
    try {
      do {
        again = false
        for (const account of accounts()) if (wanted) await walk(account)
      } while (again && wanted)
    } finally {running = false}
  }
  return {start,stop() {wanted = false},playing(on) {playing = on}}
}
module.exports = {createSurvey}
