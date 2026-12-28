const { app,ipcMain,safeStorage,shell } = require('electron')
const { readFileSync,renameSync,writeFileSync } = require('node:fs')
const { join } = require('node:path')
const { hub } = require('../../packages/connections/hub.cjs')
const { accounts,systemVault } = require('./accounts.cjs')
const { tr } = require('../../packages/language/translate.mjs')

// packages answers with the active connection extensions.
function registerConnections(window,trusted,packages) {
  const vault = systemVault(safeStorage)
  const at = name=>join(app.getPath('userData'),name)
  const index = at('connections.json')
  const sources = hub({
    folder:at('remote'),
    // Jellyfin keeps the file it had before other accounts existed.
    store:id=>accounts(at(id==='jellyfin' ? 'jellyfin.json' : 'connection.'+id+'.json'),vault),
    read() {
      try {return JSON.parse(readFileSync(index,'utf8'))} catch {return {}}
    },
    write(data) {
      writeFileSync(index+'.tmp',JSON.stringify(data),{mode:0o600})
      renameSync(index+'.tmp',index)
    },
    open:url=>void shell.openExternal(url).catch(()=>{}),
    changed:()=>{if (!window.isDestroyed()) window.webContents.send('connections:changed')}
  })
  let ready
  async function update(gone) {
    if (gone) await sources.erase(gone)
    sources.sync(await packages())
  }
  function handle(channel,run) {
    ipcMain.handle('connections:'+channel,async(event,...args)=>{
      if (!trusted(event)) throw Error(tr('Acces indisponibil.'))
      ready ??= update().catch(error=>{
        ready = undefined
        throw error
      })
      await ready
      return run(...args)
    })
  }
  handle('list',sources.list)
  handle('call',sources.call)
  handle('add',sources.add)
  handle('remove',sources.remove)
  const {leave,stop} = sources
  window.webContents.on('render-process-gone',leave)
  window.webContents.on('did-start-navigation',(_e,_url,inPlace,main)=>{
    if (main && !inPlace) leave()
  })
  window.on('closed',()=>{
    let finished = false
    const ending = stop().catch(()=>{})
    // Sessions that are not saved are closed on their servers first. Each has at most a few seconds.
    app.on('will-quit',event=>{
      if (finished) return
      event.preventDefault()
      void ending.finally(()=>{
        finished = true
        app.quit()
      })
    })
  })
  return {...sources,update}
}
module.exports = {registerConnections}
