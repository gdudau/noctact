const { code } = require('../../packages/audio/harmony.mjs')
const { grid,cues,stars,title } = require('./foreign.cjs')
const { scan,number,invalid } = require('./xml.cjs')

// Reads collection.nml of Traktor. Its seven colours start from one; NOCTACT has turquoise in between.
const labels = [undefined,0,1,2,3,5,6,7]
const gridMark = '4'
// Lists that Traktor fills by itself.
const own = new Set(['_LOOPS','_RECORDINGS'])

// "C:" + "/:Music/:" + "a.mp3" becomes C:/Music/a.mp3. A Mac names the disk, and the path starts below it.
function place({VOLUME='',DIR='',FILE=''}) {
  const path = DIR.replaceAll('/:','/')+FILE
  return /^[a-z]:$/i.test(VOLUME) ? VOLUME+path : path
}
function describe({location,info,tempo,key,marks}) {
  const beats = marks.filter(({type})=>type===gridMark)
  const tonic = number(key)
  const colour = labels[number(info.COLOR)]
  return {id:undefined,location:location.VOLUME+location.DIR+location.FILE,path:place(location),
    // Only whole kilobytes are written.
    size:number(info.FILESIZE)*1024||undefined,slack:1024,
    grid:beats.length ? grid([tempo,...beats.flatMap(({bpm})=>bpm ? [bpm] : [])],beats[0].at,1) : undefined,
    // The mark named AutoGrid is placed by Traktor on every track.
    cues:cues(marks.filter(({type,name})=>type!==gridMark && name!=='AutoGrid')),
    rating:stars(number(info.RANKING)),key:tonic>=0 && tonic<24 ? code(tonic%12,tonic>=12) : null,
    tags:colour===undefined ? null : 1<<colour}
}

async function parse(text) {
  if (!/<NML[\s>]/.test(text.slice(0,4096))) throw invalid()
  const tracks = [], lists = [], nodes = []
  let entry, inside, mark
  await scan(text,(name,data)=>{
    if (name==='COLLECTION' || name==='PLAYLISTS' || name==='SETS') inside = name
    else if (inside==='COLLECTION') {
      if (name==='ENTRY') entry = {info:{},marks:[]}
      else if (!entry) return
      else if (name==='LOCATION') entry.location = data
      else if (name==='INFO') entry.info = data
      else if (name==='TEMPO') entry.tempo = number(data.BPM)
      else if (name==='MUSICAL_KEY') entry.key = data.VALUE
      else if (name==='CUE_V2') entry.marks.push(mark = {name:data.NAME,type:data.TYPE,at:number(data.START)/1000,pad:number(data.HOTCUE)})
      else if (name==='GRID' && mark) mark.bpm = number(data.BPM)
    } else if (inside==='PLAYLISTS') {
      if (name==='NODE') {
        const node = {name:data.NAME??''}
        if (data.TYPE==='PLAYLIST' && !own.has(node.name)) {
          node.list = {name:title(nodes.slice(1).map(({name})=>name),node.name),byPlace:true,keys:[]}
          lists.push(node.list)
        }
        nodes.push(node)
      } else if (name==='PRIMARYKEY') nodes.at(-1)?.list?.keys.push(data.KEY)
    }
  },name=>{
    if (name===inside) inside = undefined
    else if (name==='NODE') nodes.pop()
    else if (name==='CUE_V2') mark = undefined
    else if (name==='ENTRY' && entry) {
      // Remix sets are not tracks.
      if (entry.location && !/\.set$/i.test(entry.location.FILE)) tracks.push(describe(entry))
      entry = undefined
    }
  })
  return {tracks,lists}
}
module.exports = {parse,place}
