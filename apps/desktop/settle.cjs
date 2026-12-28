const {existsSync,writeFileSync} = require('node:fs')
const {join} = require('node:path')
const {empty} = require('./page.cjs')

const patience = 8000
const read = 'JSON.stringify(Object.fromEntries(Object.keys(localStorage).map(key=>[key,localStorage.getItem(key)])))'
// What the new address already has is newer.
const write = kept=>'(kept=>{for (const [key,value] of Object.entries(kept)) if (localStorage.getItem(key)===null) localStorage.setItem(key,value)})('+
  JSON.stringify(kept)+')'

// Until 0.40 the interface was opened as file://, and the browser keeps settings for each address.
// They are copied once, in a window that nobody sees. The answer closes that window, after the console is open.
async function settle(BrowserWindow,folder) {
  const done = join(folder,'address.moved')
  if (existsSync(done)) return ()=>{}
  const window = new BrowserWindow({show:false,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}})
  let timer
  const late = new Promise((_,no)=>{timer = setTimeout(()=>no(Error('settings')),patience)})
  try {
    await Promise.race([late,(async()=>{
      await window.loadFile(join(__dirname,'empty.html'))
      const kept = await window.webContents.executeJavaScript(read)
      await window.loadURL(empty)
      await window.webContents.executeJavaScript(write(JSON.parse(kept)))
      window.webContents.session.flushStorageData()
      writeFileSync(done,'')
    })()])
  } catch (error) {
    // The next start tries again. Meanwhile the copy in the library brings back the most important ones.
    console.error(error)
  } finally {clearTimeout(timer)}
  return ()=>window.destroy()
}
module.exports = {settle,read,write}
