const { app,dialog,ipcMain } = require('electron')
const { writeFile } = require('node:fs/promises')
const { basename,extname,isAbsolute,join } = require('node:path')
const { manager } = require('../../packages/extension-host/manager.cjs')
const { readExtension } = require('../../packages/extension-host/manifest.cjs')
const { included } = require('../../packages/extension-host/included.cjs')
const { shareLanguages } = require('./language.cjs')
const { shareThemes } = require('./theme.cjs')
const { saveTemplate,saveTheme,saveTool } = require('./template.cjs')
const { tr, watch } = require('../../packages/language/translate.mjs')

function registerExtensions(window,trusted,db,update=async()=>{}) {
  const file = join(app.getPath('userData'),'extensions.sqlite')
  let pending, timer
  // Several texts in a row become one refresh of the page.
  function notify() {
    timer ??= setTimeout(()=>{
      timer = undefined
      if (!window.isDestroyed()) window.webContents.send('extensions:changed')
    },150)
  }
  const languages = shareLanguages(window), themes = shareThemes(window)
  function share(host) {
    languages(host.languages())
    themes(host.themes())
  }
  function service() {
    pending ??= Promise.all(included.map(name=>readExtension(join(__dirname,'../../extensions',name))))
      .then(items=>{
        const host = manager(file,items,db,notify)
        share(host)
        host.resume()
        return host
      })
      // A failed start is tried again at the next request.
      .catch(error=>{
        pending = undefined
        throw error
      })
    return pending
  }
  function handle(channel,callback) {
    ipcMain.handle('extensions:'+channel,async (event,...args)=>{
      if (!trusted(event)) throw Error(tr('Acces indisponibil.'))
      const host = await service()
      return callback(host,...args)
    })
  }
  handle('list',host=>host.list())
  handle('languages',host=>host.languages())
  handle('themes',host=>host.themes())
  handle('themeTemplate',(host,id)=>saveTheme(window,id,host.item(id)))
  handle('toolTemplate',()=>saveTool(window))
  handle('template',(host,id)=>saveTemplate(window,id && host.item(id)))
  // The settings page and the side panel both show the list, so each change is announced.
  async function changed(task) {
    try {return await task} finally {notify()}
  }
  handle('change',(host,id,action)=>changed((async()=>{
    const items = host.list()
    const source = items.find(item=>item.id===id)?.source
    const next = host.change(id,action)
    // An uninstalled connection also loses its saved accounts.
    share(host)
    if (source) await update(action==='remove' ? source.provider : undefined)
    return next
  })()))
  handle('configure',(host,id,key,value)=>changed(host.configure(id,key,value)))
  handle('save',async (host,id,save)=>{
    const {name,text} = host.prepare(id,save)
    const kind = extname(name).slice(1)
    const {canceled,filePath} = await dialog.showSaveDialog(window,{
      title:tr('Salvează fișierul extensiei'),defaultPath:name,filters:[{name:kind.toUpperCase(),extensions:[kind]}]
    })
    if (canceled || !filePath) return null
    await writeFile(filePath,text,'utf8')
    return basename(filePath)
  })
  handle('run',(host,id,command,state)=>host.execute(id,command,state))
  const install = (host,path)=>changed(host.install(path).then(list=>{
    share(host)
    return list
  }))
  // The system cannot offer files and folders in the same window, so each has its own button.
  handle('install',async (host,kind)=>{
    const {canceled,filePaths} = await dialog.showOpenDialog(window,kind==='zip' ? {
      title:tr('Alege pachetul NOCTACT primit'),properties:['openFile'],filters:[{name:'ZIP',extensions:['zip']}]
    } : {title:tr('Alege directorul extensiei NOCTACT'),properties:['openDirectory']})
    return canceled || !filePaths.length ? host.list() : install(host,filePaths[0])
  })
  // A package dropped on the page.
  handle('installFile',(host,path)=>{
    if (typeof path!=='string' || !isAbsolute(path)) throw Error(tr('Trage un fișier ZIP sau un director de pe acest calculator.'))
    return install(host,path)
  })
  ipcMain.on('extensions:emit',async (event,events,state)=>{
    if (!trusted(event) || !Array.isArray(events)) return
    try {
      const host = await service()
      for (const {name,side} of events.slice(0,16)) host.emit(name,side,state)
    } catch { /* Playback never depends on extensions. */ }
  })
  const unwatch = watch(notify)
  window.webContents.once('did-finish-load',()=>service().catch(()=>{}))
  window.on('closed',()=>{
    unwatch()
    clearTimeout(timer)
    pending?.then(host=>host.close()).catch(()=>{})
  })
  return {connections:async()=>(await service()).connections()}
}
module.exports = {registerExtensions}
