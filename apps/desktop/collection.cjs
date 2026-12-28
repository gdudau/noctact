const { writeFile } = require('node:fs/promises')
const { dialog } = require('electron')
const { basename } = require('node:path')
const { programs } = require('./programs.cjs')
const { compose } = require('./rekordboxFile.cjs')
const { refind, playable, each } = require('./refind.cjs')
const { plural, tr } = require('../../packages/language/translate.mjs')

// The same collection may be imported again. A playlist that did not change is not doubled.
function gather(db,lists) {
  const old = db.change({})
  let made = 0
  for (const {name,ids} of lists) {
    if (!ids.length) continue
    const same = ids.join()
    if (old.some(list=>!list.rules && (list.name===name || list.name.startsWith(name+' (')) && list.tracks.join()===same)) continue
    db.collect(name,ids)
    made++
  }
  return made
}

// "Elsewhere" is asked for a folder when some files are not where the program knew them. Null gives up the import.
async function load(db,file,elsewhere,program='rekordbox') {
  const {read,facts} = programs[program]
  const {tracks,lists} = await read(file)
  const known = tracks.filter(({path})=>path && playable(path))
  const {found,within} = await refind(known,db.files().map(({path})=>path))
  if (found.size<known.length) {
    const folder = await elsewhere(known.length-found.size,known.length)
    if (folder===null) return null
    if (folder) await within(folder)
  }
  // A damaged tag leaves only its own track without cues.
  if (facts) await each([...found],async([track,{path}])=>{
    Object.assign(track,await facts(path).catch(()=>({})))
  },4)
  const kept = known.filter(track=>found.has(track))
  const rows = db.insert(kept.map(track=>found.get(track)))
  const items = kept.map((track,i)=>({...track,id:rows[i].id}))
  const adopted = db.adopt(items)
  const byId = new Map(items.map((item,i)=>[kept[i].id,item.id])), byPlace = new Map(items.map(item=>[item.location,item.id]))
  const made = gather(db,lists.map(({name,byPlace:located,keys})=>({name,
    ids:[...new Set(keys.map(key=>(located ? byPlace : byId).get(key)).filter(Boolean))]})))
  const {lists:next,cues} = db.snapshot()
  return {rows:adopted,lists:next,cues,made,missed:known.length-kept.length,refused:tracks.length-known.length}
}

async function importCollection(window,db,program) {
  if (!Object.hasOwn(programs,program)) throw Error(tr('Program necunoscut'))
  const {name,title,pick} = programs[program]
  const {canceled,filePaths} = await dialog.showOpenDialog(window,{title:tr(title),...pick})
  if (canceled || !filePaths[0]) return null
  return load(db,filePaths[0],async(lost,all)=>{
    const {response} = await dialog.showMessageBox(window,{
      type:'question',title:name,noLink:true,defaultId:0,cancelId:2,
      message:plural(lost,'O piesă din {all} nu este la locul știut de {program}.','{count} piese din {all} nu sunt la locul știut de {program}.',
        '{count} de piese din {all} nu sunt la locul știut de {program}.',{all,program:name}),
      detail:tr('Dacă fișierele sunt în alt director, de exemplu copiate de pe alt calculator, alege directorul lor. Subdirectoarele sunt incluse.'),
      buttons:[tr('Alege directorul…'),tr('Continuă fără ele'),tr('Renunță')]
    })
    if (response===2) return null
    if (response===1) return undefined
    const {canceled,filePaths} = await dialog.showOpenDialog(window,{title:tr('Alege directorul cu muzică'),properties:['openDirectory']})
    return canceled ? null : filePaths[0]
  },program)
}
// The page sends the playlists, because only it knows the tracks of the smart ones.
async function save(db,file,{lists,all,from,to}) {
  const clean = lists.map(({name,tracks})=>({name:String(name),tracks:tracks.map(String)}))
  const {text,...counts} = compose({...db.hand(all ? undefined : clean.flatMap(({tracks})=>tracks)),lists:clean},{from:String(from),to:String(to)})
  await writeFile(file,text)
  return {name:basename(file),...counts}
}
async function exportCollection(window,db,request) {
  const name = request.all ? 'NOCTACT' : request.lists[0].name.replace(/[<>:"/\\|?*]/g,'-')
  const {canceled,filePath} = await dialog.showSaveDialog(window,{
    title:tr('Exportă pentru Rekordbox'),defaultPath:name+'.xml',filters:[{name:'Rekordbox XML',extensions:['xml']}]
  })
  return canceled || !filePath ? null : save(db,filePath,request)
}
module.exports = {load,save,importCollection,exportCollection}
