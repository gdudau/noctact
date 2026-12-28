const { camelot } = require('../../packages/audio/harmony.mjs')
const { grid,cues,stars,title } = require('./foreign.cjs')
const { scan,number,invalid } = require('./xml.cjs')

// Reads the collection that Rekordbox writes with "Export Collection in xml format".
// In the order of the labels: red, orange, yellow, green, turquoise, blue, purple and pink.
const colours = [0xFF0000,0xFFA500,0xFFFF00,0x00FF00,0x25FDE9,0x0000FF,0x660099,0xFF007F]

// file://localhost/C:/Music/a%20b.mp3 becomes C:/Music/a b.mp3. Streams and other computers have no path.
function place(location='') {
  const found = /^file:\/\/(?:localhost)?(\/.*)$/i.exec(location)
  if (!found) return
  let path = found[1]
  try {path = decodeURIComponent(path)} catch { /* A stray percent sign belongs to the name. */ }
  return /^\/[a-z]:/i.test(path) ? path.slice(1) : path
}

function describe({data,tempos,marks}) {
  const key = camelot(data.Tonality)
  const slot = data.Colour ? colours.indexOf(Number(data.Colour)) : -1
  const [first] = tempos
  return {id:data.TrackID,location:data.Location,path:place(data.Location),size:number(data.Size)||undefined,
    grid:first && grid(tempos.map(({bpm})=>bpm),first.start,first.metre==='4/4' ? first.beat : undefined),
    cues:cues(marks),rating:stars(number(data.Rating)),
    key:key ? key.n+(key.minor?'A':'B') : null,tags:slot<0 ? null : 1<<slot}
}

async function parse(text) {
  if (!/<DJ_PLAYLISTS[\s>]/.test(text.slice(0,4096))) throw invalid()
  const tracks = [], lists = [], nodes = []
  let track, inside
  await scan(text,(name,data)=>{
    if (name==='COLLECTION' || name==='PLAYLISTS') inside = name
    else if (inside==='COLLECTION') {
      if (name==='TRACK') track = {data,tempos:[],marks:[]}
      else if (name==='TEMPO') track?.tempos.push({start:number(data.Inizio),bpm:number(data.Bpm),metre:data.Metro,beat:number(data.Battito)})
      else if (name==='POSITION_MARK') track?.marks.push({pad:number(data.Num),at:number(data.Start)})
    } else if (inside==='PLAYLISTS') {
      if (name==='NODE') {
        const node = {name:data.Name??''}
        if (data.Type==='1') {
          node.list = {name:title(nodes.slice(1).map(({name})=>name),node.name),byPlace:data.KeyType==='1',keys:[]}
          lists.push(node.list)
        }
        nodes.push(node)
      } else if (name==='TRACK') nodes.at(-1)?.list?.keys.push(data.Key)
    }
  },name=>{
    if (name===inside) inside = undefined
    else if (name==='NODE') nodes.pop()
    else if (name==='TRACK' && track) {
      tracks.push(describe(track))
      track = undefined
    }
  })
  return {tracks,lists}
}
module.exports = {parse,place,colours}
