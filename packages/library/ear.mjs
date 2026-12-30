// While music plays, the analysis works a quarter of the time, so the sound keeps its share of the processor.
const ease = 3
const often = 1500

/** Listens to the tracks of the library that were not heard yet, one at a time, after their names were read.
 * @typedef {{bpm:number|null,key:string|null,energy?:number|null}} Facts
 * @typedef {import('../sources/desktop').Entry} Entry
 * @param {{
 *   db:{unheard():string[],row(id:string):Entry|undefined,heard(row:Entry,facts:Facts):Entry|undefined},
 *   hear:(id:string)=>Promise<Facts>,
 *   send:(news:{rows:Entry[],remaining:number,failures:number,listening:true})=>void,
 *   wait?:(time:number)=>Promise<unknown>
 * }} ports */
export function createEar({db,hear,send,wait=time=>new Promise(done=>setTimeout(done,time))}) {
  let running = false, wanted = false, playing = false, closed = false
  // A file that cannot be opened now, such as one on a removed card, is tried again at the next start.
  const failed = new Set()
  const waiting = ()=>wanted ? db.unheard().filter(id=>!failed.has(id)) : []
  async function start() {
    wanted = true
    if (running) return
    running = true
    let changed = /** @type {Entry[]} */([]), last = 0
    const tell = remaining=>{
      send({rows:changed.flatMap(({id})=>db.row(id)??[]),remaining,failures:0,listening:true})
      changed = []
      last = Date.now()
    }
    try {
      // New tracks may arrive meanwhile, so the list is read again until nothing is left.
      for (let ids=waiting();ids.length;ids=waiting()) for (const [i,id] of ids.entries()) {
        if (!wanted) break
        const row = db.row(id)
        if (!row) continue
        if (Date.now()-last>often) tell(ids.length-i)
        const began = Date.now()
        try {
          const next = db.heard(row,await hear(id))
          if (next) changed.push(next)
          // The file changed meanwhile. Its new version waits to be read first.
          else failed.add(id)
        } catch {failed.add(id)}
        if (playing) await wait((Date.now()-began)*ease)
      }
      if (last && !closed) tell(0)
    } finally {running = false}
  }
  // The track that is heard right now is still finished and kept.
  // After close the library can no longer be read. What was found is already kept there.
  return {start,stop() {wanted = false},close() {wanted = false; closed = true},playing(on) {playing = on}}
}
