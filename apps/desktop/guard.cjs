const {app,dialog,Menu} = require('electron')
const { tr, watch } = require('../../packages/language/translate.mjs')

// Follows the language.
watch(()=>{if (app.isReady()) installMenu()})

// Reload and Ctrl+W are left out on purpose. Both would stop a running set.
function installMenu() {
  const view = [{role:'resetZoom'},{role:'zoomIn'},{role:'zoomOut'},{role:'togglefullscreen'}]
  if (!app.isPackaged) view.push({role:'toggleDevTools'})
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {label:tr('Fișier'),submenu:[{role:'quit',label:tr('Închide NOCTACT')}]},
    {role:'editMenu',label:tr('Editare')},
    {label:tr('Vedere'),submenu:view}
  ]))
}

// The dialog is asynchronous because the main process also streams the audio files.
function confirmClose(window) {
  let asking = false
  window.webContents.on('will-prevent-unload',async ()=>{
    if (asking) return
    asking = true
    const {response} = await dialog.showMessageBox(window,{
      type:'warning',title:'NOCTACT',message:tr('O piesă este în redare sau mixul se înregistrează.'),
      detail:tr('La închidere muzica se oprește. Înregistrarea, piesele de pe deck-uri și Sidelist se salvează.'),
      buttons:[tr('Continuă mixul'),tr('Oprește și închide')],defaultId:0,cancelId:0,noLink:true
    })
    asking = false
    // A second close() after a cancelled unload leaves Electron hanging. destroy() still emits closed.
    if (response===1 && !window.isDestroyed()) window.destroy()
  })
}
// True starts the interface again, false closes the application.
async function askCrash(window) {
  const {response} = await dialog.showMessageBox(window,{
    type:'error',title:'NOCTACT',message:tr('Interfața s-a oprit de două ori la rând.'),
    detail:tr('Biblioteca și piesele de pe deck-uri sunt salvate. Dacă se repetă, închide aplicația și pornește-o din nou.'),
    buttons:[tr('Repornește interfața'),tr('Închide NOCTACT')],defaultId:0,cancelId:0,noLink:true
  })
  if (response===1 && !window.isDestroyed()) window.destroy()
  return response===0
}
module.exports = {installMenu,confirmClose,askCrash}
