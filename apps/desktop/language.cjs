const { app,ipcMain } = require('electron')
const { readFileSync,writeFileSync } = require('node:fs')
const { join } = require('node:path')
const { choose,initial,known,pack,publish } = require('../../packages/language/dictionaries.mjs')

const file = ()=>join(app.getPath('userData'),'language.json')
let saved

// The interface keeps the choice. This copy is for the dialogs that open before the interface.
// The texts of a pack are kept too, because the packs are read later.
function startLanguage() {
  try {
    const {language,name,texts} = JSON.parse(readFileSync(file(),'utf8'))
    if (texts && typeof texts==='object') publish([{id:language,name,texts}])
    saved = choose(language)
  } catch {choose(initial)}
}
function registerLanguage(trusted) {
  ipcMain.on('language',(event,id)=>{
    if (!trusted(event) || !known(id) || id===saved) return
    choose(id)
    saved = id
    try {writeFileSync(file(),JSON.stringify({language:id,...pack(id)}))}
    catch (error) {console.error(error)}
  })
}
// Announces the installed packs, only when they are different.
function shareLanguages(window) {
  let last
  return packs=>{
    const now = packs.map(({id})=>id).join(' ')
    if (now===last) return
    const first = last===undefined
    last = now
    publish(packs)
    if (!first && !window.isDestroyed()) window.webContents.send('languages:changed')
  }
}
module.exports = {startLanguage,registerLanguage,shareLanguages}
