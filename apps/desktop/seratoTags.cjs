const { open } = require('node:fs/promises')
const { grid,cues } = require('./foreign.cjs')
const { blobs } = require('./blobs.cjs')

const marksName = 'Serato Markers2', gridName = 'Serato BeatGrid'

// A version, then text in base 64, then entries: a name, a length and the content.
function marks(data) {
  const list = Buffer.from(data.toString('latin1',2).replace(/\0[\s\S]*$/,'').replace(/\s/g,''),'base64')
  const found = {marks:[]}
  for (let at=2;at<list.length;) {
    const end = list.indexOf(0,at)
    if (end<=at || end+5>list.length) break
    const name = list.toString('latin1',at,end), from = end+5, to = from+list.readUInt32BE(end+1)
    if (to>list.length) break
    if (name==='CUE' && to-from>=6) found.marks.push({pad:list[from+1],at:list.readUInt32BE(from+2)/1000})
    else if (name==='COLOR' && to-from>=4) found.colour = [...list.subarray(from+1,from+4)]
    at = to
  }
  return found
}
// Every mark but the last tells how many beats follow until the next one. The last one has the tempo.
function beats(data) {
  if (data.length<14) return
  const count = data.readUInt32BE(2)
  if (count<1 || data.length<6+count*8) return
  const at = i=>data.readFloatBE(6+i*8)
  const tempos = [data.readFloatBE(6+count*8-4)]
  for (let i=0;i<count-1;i++) tempos.push(data.readUInt32BE(6+i*8+4)*60/(at(i+1)-at(i)))
  return grid(tempos,at(0),1)
}
// Serato has many shades. The nearest label is taken, and white or grey means no colour.
function label([r,g,b]) {
  const high = Math.max(r,g,b), range = high-Math.min(r,g,b)
  if (!high || range/high<.2) return null
  const hue = 60*(high===r ? ((g-b)/range+6)%6 : high===g ? (b-r)/range+2 : (r-g)/range+4)
  const limits = [15,45,70,155,195,250,290,345]
  const slot = limits.findIndex(limit=>hue<limit)
  return 1<<(slot<0 ? 0 : slot)
}

// The cues, the grid and the colour that Serato wrote in an audio file.
async function facts(path) {
  const file = await open(path)
  try {
    const found = await blobs(file,[marksName,gridName])
    const {marks:list=[],colour} = found.has(marksName) ? marks(found.get(marksName)) : {}
    return {cues:cues(list),grid:found.has(gridName) ? beats(found.get(gridName)) : undefined,tags:colour ? label(colour) : null}
  } finally {await file.close()}
}
module.exports = {facts,marks,beats,label}
