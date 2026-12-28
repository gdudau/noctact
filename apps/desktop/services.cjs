const {app, ipcMain} = require('electron')
const {isAbsolute,join} = require('node:path')
const {Readable} = require('node:stream')
const {createDecks} = require('./decks.cjs')
const {createSounds} = require('./sounds.cjs')
const {createWaves} = require('./waves.cjs')

function register(window,db) {
  const trusted = event => event.sender === window.webContents &&
    event.senderFrame === window.webContents.mainFrame

  require('./language.cjs').registerLanguage(trusted)
  require('./theme.cjs').registerTheme(window,trusted)
  const extensions = require('./extensions.cjs').registerExtensions(window,trusted,db,gone=>sources.update(gone))
  const sources = require('./connections.cjs').registerConnections(window,trusted,extensions.connections)
  require('./library.cjs').registerLibrary(window,trusted,sources,db)
  require('./recording.cjs').registerRecording(window,trusted)
  ipcMain.handle('metrics', event => {
    if (!trusted(event)) return
    const processes = app.getAppMetrics()
    return {
      cpu: processes.reduce((sum,p) => sum + p.cpu.percentCPUUsage, 0),
      ram: processes.reduce((sum,p) => sum + p.memory.workingSetSize, 0) / 1024
    }
  })
  const sounds = createSounds(join(app.getPath('userData'),'scratch'))
  const waves = createWaves(join(app.getPath('userData'),'waves'))
  void waves.prune().catch(()=>{})
  const decks = createDecks({sounds,waves,
    async open(id,signal) {
      const remote = sources.audio(id,signal)
      if (!remote) {
        const file = db.path(id)
        return file && isAbsolute(file) ? file : undefined
      }
      const response = await remote
      if (response.ok && response.body) return Readable.fromWeb(response.body)
      await response.body?.cancel()
    },
    learn(id,{level,key}) {
      if (level) db.level(id,level)
      if (key) db.key(id,key)
    }
  })
  const known = (event,index,id)=>trusted(event) && [0,1].includes(index) && typeof id==='string'
  ipcMain.on('cancel',(event,index)=>{
    if (trusted(event)) decks.cancel(index)
  })
  ipcMain.handle('peaks',(event,index,id,duration)=>
    known(event,index,id) && Number.isFinite(duration) && duration>0 ? decks.measure(index,id,duration) : null)
  ipcMain.handle('sound',(event,index,id,at)=>
    known(event,index,id) && Number.isFinite(at) && at>=0 ? decks.sound(index,id,at) : null)
  window.webContents.on('render-process-gone',decks.stop)
  window.on('closed',()=>{
    decks.stop()
    sounds.clear()
  })
}
module.exports = { register }
