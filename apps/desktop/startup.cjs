const {app,dialog} = require('electron')
const {join} = require('node:path')
const {openLibrary,saveBackup} = require('./recovery.cjs')
const { current, tr } = require('../../packages/language/translate.mjs')

function ask(saved) {
  const choices = [
    ...(saved ? [['restore',tr('Restaurează copia')]] : []),
    ['new',tr('Începe o bibliotecă nouă')],['quit',tr('Închide')]
  ]
  const answer = dialog.showMessageBoxSync({
    type:'error',title:'NOCTACT',
    message:tr('Biblioteca este deteriorată și nu poate fi deschisă.'),
    detail:(saved ? tr('Există o copie de siguranță din {date}.',{date:saved.toLocaleString(current()==='ro' ? 'ro-RO' : current())}) :
      tr('Nu există o copie de siguranță utilizabilă.'))+'\n'+
      tr('Fișierul deteriorat se păstrează în {folder}. Piesele audio rămân neatinse.',{folder:app.getPath('userData')}),
    buttons:choices.map(([,label])=>label),
    defaultId:saved?0:choices.length-1,cancelId:choices.length-1,noLink:true
  })
  return choices[answer]?.[0]
}

function startLibrary() {
  const file = join(app.getPath('userData'),'deckforge.sqlite')
  const db = openLibrary(file,ask)
  if (db) saveBackup(db,file).catch(error=>console.error(tr('Copia de siguranță a eșuat.'),error))
  return db
}
module.exports = {startLibrary}
