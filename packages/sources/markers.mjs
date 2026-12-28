export function createMarkers() {
  const storage = new Map()
  const listeners = new Set()
  const empty = Object.freeze(Array(8).fill(undefined))
  const read = id => storage.get(id) ?? empty
  function edit(id,slot,time,erase) {
    if (!id || !Number.isInteger(slot) || slot<0 || slot>=8) return
    const points = read(id)
    if (!erase && points[slot] !== undefined) return points[slot]
    const next = points.slice()
    next[slot] = erase ? undefined : time
    storage.set(id,Object.freeze(next))
    listeners.forEach(callback=>callback())
  }
  function restore(rows) {
    storage.clear()
    for (const {id,slot,position} of rows) {
      const points = read(id).slice()
      points[slot] = position
      storage.set(id,Object.freeze(points))
    }
    listeners.forEach(callback=>callback())
  }
  function subscribe(callback) {
    listeners.add(callback)
    return ()=>{ listeners.delete(callback) }
  }
  return {read,edit,subscribe,restore}
}

export const markers = createMarkers()
