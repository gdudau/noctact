const {app,ipcMain,protocol,dialog} = require('electron')
const {join} = require('node:path')
const {respond} = require('./media.cjs')
const {createArtwork} = require('./artwork.cjs')
const {show} = require('../../packages/connections/pictures.cjs')
const {probe} = require('./metadata.cjs')
const {createIndexing} = require('./indexing.cjs')
const {createEar} = require('../../packages/library/ear.mjs')
const {hear} = require('./tempo.cjs')
const {createSurvey} = require('./survey.cjs')
const {listenTo} = require('./listenTo.cjs')
const {inspect} = require('./inspect.cjs')
const {missing,locate} = require('./locate.cjs')
const m3u = require('./m3u.cjs')
const {fileName} = require('./m3uText.cjs')
const {importCollection,exportCollection} = require('./collection.cjs')
const {formats} = require('./upkeep.cjs')
const { tr } = require('../../packages/language/translate.mjs')

function registerLibrary(window,trusted,sources,db) {
  const artwork = createArtwork(join(app.getPath('userData'),'covers'))
  protocol.handle('deckmedia',request=>{
    const {host,searchParams} = new URL(request.url)
    if (host==='web') return show(artwork(Object.fromEntries(searchParams)))
    return host==='local' ? respond(db,request) : sources.respond(request)
  })
  let closed = false
  const controller = new AbortController()
  function send(channel,data) {
    if (!closed && !window.isDestroyed()) window.webContents.send(channel,data)
  }
  const index = createIndexing({db,probe,signal:controller.signal,send(data) {
    send('library:updates',data)
    if (!data.remaining && listening) void ear.start()
  }})
  // Only when the person asks for it: a large library takes hours.
  let listening = false
  const ear = createEar({db,send:data=>send('library:updates',data),
    hear:id=>hear(db.path(id),db.row(id).duration??0,controller.signal,true)})
  const survey = createSurvey({db,send:data=>send('library:survey',data),...listenTo(sources,controller.signal)})
  // The same walk through the library, with another question. The page reads the findings when it shows them.
  const inspector = createEar({db:{unheard:db.unchecked,row:db.row,heard:db.checked},
    hear:id=>inspect(db.path(id),db.row(id).duration??0,controller.signal),
    send:({remaining})=>send('library:checkup',{active:remaining>0,left:remaining})})
  function handle(channel,callback) {
    ipcMain.handle('library:'+channel,(event,...args)=>{
      if (!trusted(event) || closed) throw Error(tr('Acces indisponibil'))
      return callback(...args)
    })
  }
  handle('snapshot',()=>{
    const data = db.snapshot()
    void index(data.tracks)
    return data
  })
  handle('import',entries=>{
    const rows = db.insert(entries)
    void index(rows)
    return rows
  })
  handle('missing',async()=>(await missing(db)).map(({id})=>id))
  handle('remove',ids=>{
    db.remove(ids.map(String))
    return db.snapshot().lists
  })
  // The path stays in this process. The page only names the track.
  handle('locate',async id=>{
    const {canceled,filePaths} = await dialog.showOpenDialog(window,{
      title:tr('Localizează fișierul audio'),properties:['openFile'],filters:[{name:tr('Fișiere audio'),extensions:formats}]
    })
    if (canceled || !filePaths[0]) return null
    try {
      const rows = await locate(db,String(id),filePaths[0])
      void index(rows)
      return {rows}
    } catch (error) {
      return {rows:[],error:error.code==='DUPLICATE' ? 'DUPLICATE' : 'INVALID'}
    }
  })
  handle('kept',()=>db.kept())
  handle('keep',changes=>db.keep(changes))
  handle('listen',on=>{
    listening = on===true
    if (listening) void ear.start()
    else ear.stop()
  })
  handle('survey',on=>{
    if (on===true) void survey.start()
    else survey.stop()
  })
  handle('checkup',async on=>{
    if (on===true) void inspector.start().catch(()=>{})
    else inspector.stop()
  })
  handle('findings',()=>db.findings())
  handle('distant',db.distant)
  handle('playing',on=>[ear,survey,inspector].forEach(job=>job.playing(on===true)))
  handle('energy',db.chooseEnergy)
  handle('cue',db.cue)
  handle('tempo',db.tempo)
  handle('grid',db.grid)
  handle('playlist',db.change)
  handle('measure',db.measure)
  handle('key',db.chooseKey)
  handle('history',()=>db.history())
  handle('played',play=>db.played(play))
  handle('editHistory',(action,part)=>db.editHistory(action,part))
  handle('guestKey',db.guestKey)
  handle('rate',db.rate)
  handle('tag',db.tag)
  handle('nameTag',db.nameTag)
  const kinds = [{name:tr('Playlist M3U'),extensions:['m3u8','m3u']}]
  // Like above, the page receives only names, never the chosen path.
  handle('importList',async()=>{
    const {canceled,filePaths} = await dialog.showOpenDialog(window,{
      title:tr('Importă un playlist'),properties:['openFile'],filters:kinds
    })
    if (canceled || !filePaths[0]) return null
    const result = await m3u.load(db,filePaths[0])
    void index(result.rows)
    return result
  })
  handle('importCollection',async program=>{
    const result = await importCollection(window,db,program)
    if (result) void index(result.rows)
    return result
  })
  handle('exportCollection',request=>exportCollection(window,db,request))
  handle('exportList',async id=>{
    const list = db.entries(id)
    if (!list) throw Error(tr('Playlist inexistent'))
    const {canceled,filePath} = await dialog.showSaveDialog(window,{
      title:tr('Exportă playlistul'),defaultPath:fileName(list.name),filters:kinds
    })
    return canceled || !filePath ? null : m3u.save(db,id,filePath)
  })
  window.on('closed',()=>{
    closed = true
    ear.close()
    inspector.close()
    survey.stop()
    controller.abort()
    db.close()
  })
}
module.exports = {registerLibrary}
