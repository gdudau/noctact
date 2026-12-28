const {app, BrowserWindow, dialog, session, protocol} = require('electron')
const path = require('node:path')
const {installMenu, confirmClose, askCrash} = require('./guard.cjs')
const {startLanguage} = require('./language.cjs')
const {background} = require('./theme.cjs')
const {startLibrary} = require('./startup.cjs')
const {returns, watchCrash} = require('./recover.cjs')
const {scheme, home, page} = require('./page.cjs')
const {settle} = require('./settle.cjs')
const { tr } = require('../../packages/language/translate.mjs')

// NOCTACT was called DeckForge until 0.35. The library and the key of the saved sessions belong to the old name,
// so the data folder keeps it. Windows and the taskbar receive the new one.
app.setName('dga-deckforge')
app.setPath('userData',app.getPath('userData'))

// Two processes would write the same library and accounts, and erase each other's temporary sound.
const first = app.requestSingleInstanceLock()
if (!first) app.exit(0)
app.on('second-instance',() => {
  const [window] = BrowserWindow.getAllWindows()
  if (!window) return
  if (window.isMinimized()) window.restore()
  window.show()
  window.focus()
})

// The audio process inherits this, so it must be set before Electron starts it.
require('./routing.cjs').pinStreams()

protocol.registerSchemesAsPrivileged([{
  scheme:'deckmedia',
  privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true,corsEnabled:true}
},{
  scheme,privileges:{standard:true,secure:true,supportFetchAPI:true}
}])

function openConsole(db) {
  const window = new BrowserWindow({
    title: 'NOCTACT', width: 1370, height: 900,
    icon: path.join(__dirname, 'icon.png'),
    minWidth: 980, minHeight: 700, autoHideMenuBar: true,
    backgroundColor: background(),
    webPreferences: {preload: path.join(__dirname, 'preload.cjs'), sandbox: true, contextIsolation: true, nodeIntegration: false}
  })
  window.webContents.setWindowOpenHandler(() => ({action: 'deny'}))
  window.webContents.on('will-navigate', event => {
    if (!returns(window.webContents.getURL(),event.url)) event.preventDefault()
  })
  confirmClose(window)
  require('./services.cjs').register(window,db)
  // Registered after the services, so they have already let go of the old page.
  const crashed = watchCrash({
    // Electron is still putting the old process away while it announces the crash.
    reload:() => setTimeout(() => {if (!window.isDestroyed()) window.webContents.reload()},300),
    ask:() => askCrash(window)
  })
  window.webContents.on('render-process-gone',(_event,{reason}) => void crashed(reason))
  window.loadURL(home)
}

app.whenReady().then(async () => {
  if (!first) return
  app.setName('NOCTACT')
  startLanguage()
  // Chromium asks for "midiSysex" even when a page wants plain MIDI. The interface never requests SysEx.
  session.defaultSession.setPermissionRequestHandler((_wc, permission, reply, {isMainFrame}) =>
    reply(isMainFrame && ['midi','midiSysex'].includes(permission)))
  // Chromium delays frequent settings writes by minutes. A crash must not lose a controller mapping.
  setInterval(() => session.defaultSession.flushStorageData(), 10000).unref()
  installMenu()
  protocol.handle(scheme,page(path.join(__dirname,'../../dist')))
  const db = startLibrary()
  if (!db) return app.quit()
  const settled = await settle(BrowserWindow,app.getPath('userData'))
  openConsole(db)
  settled()
}).catch(error => {
  console.error(error)
  dialog.showErrorBox(tr('NOCTACT nu a putut porni'),
    tr('Verifică dacă altă fereastră NOCTACT folosește biblioteca și dacă ai acces la directorul de date.')+'\n\n'+error.message)
  app.exit(1)
})
app.on('window-all-closed', () => app.quit())
