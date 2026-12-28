const { app,ipcMain } = require('electron')
const { readFileSync,writeFileSync } = require('node:fs')
const { join } = require('node:path')

const file = ()=>join(app.getPath('userData'),'theme.json')
const usual = '#090d12', hex = /^#[0-9a-f]{6}$/i
let saved

// The window is painted before the interface loads, so the last background is kept here.
function background() {
  try {
    const {screen} = JSON.parse(readFileSync(file(),'utf8'))
    if (hex.test(screen)) saved = screen
  } catch { /* The first start uses the dark theme. */ }
  return saved??usual
}
function registerTheme(window,trusted) {
  ipcMain.on('theme',(event,screen)=>{
    if (!trusted(event) || typeof screen!=='string' || !hex.test(screen) || screen===saved) return
    saved = screen
    window.setBackgroundColor(screen)
    try {writeFileSync(file(),JSON.stringify({screen}))} catch (error) {console.error(error)}
  })
}
// Announces the installed themes, only when they are different.
function shareThemes(window) {
  let last
  return themes=>{
    const now = JSON.stringify(themes)
    if (now===last) return
    const first = last===undefined
    last = now
    if (!first && !window.isDestroyed()) window.webContents.send('themes:changed')
  }
}
module.exports = {background,registerTheme,shareThemes}
