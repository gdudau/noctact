// Reads the metadata of the new tracks one at a time. Only ids wait here: a rating or a tag may change meanwhile,
// and a removed track must not return, so every row is read again right before it is used or sent.
function createIndexing({db,probe,send,signal}) {
  const queue = new Set()
  let running = false
  const fresh = ids=>ids.flatMap(id=>db.row(id)??[])
  return async function index(rows) {
    for (const row of rows) if (!row.indexed) queue.add(String(row.id))
    if (running) return
    running = true
    let failures = 0
    const changed = []
    let last = Date.now()
    while (queue.size && !signal.aborted) {
      const [id] = queue
      queue.delete(id)
      const row = db.row(id)
      try {
        if (row && !row.indexed) {
          const meta = await probe(db.path(id),signal)
          if (signal.aborted) return
          if (db.update(row,meta)) changed.push(id)
        }
      } catch (error) {
        failures++
        if (error.code==='ENOENT') {
          failures += queue.size
          queue.clear()
        }
      }
      if (!queue.size || Date.now()-last>600) {
        send({rows:fresh(changed.splice(0)),remaining:queue.size,failures})
        last = Date.now()
      }
    }
    running = false
  }
}
module.exports = {createIndexing}
