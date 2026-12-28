const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const { tr } = require('../language/translate.mjs')

// The start of a new extension: it works as it is, and the types help the editor complete the code.
function toolTemplate() {
  const manifest = {apiVersion:2,id:'autor.extensie',name:tr('Extensia mea'),version:'1.0.0',
    description:tr('Arată ce piesă este pe fiecare deck.'),main:'index.js',
    permissions:['decks:read','decks:track'],
    commands:[{id:'now',title:tr('Ce este pe deck-uri')}],
    settings:[{id:'tempo',type:'toggle',title:tr('Arată și BPM-ul'),value:true}]}
  const code = `/** @param {import('./sdk').DeckForge2} sdk */
function activate(sdk) {
  // ${tr('Numele „now” este cel din commands, în manifest.json. Funcția rulează când apeși butonul comenzii.')}
  sdk.register('now',({decks,settings})=>{
    // ${tr('Datele apar doar pentru permisiunile cerute în manifest.json. Lista lor este în sdk.d.ts.')}
    const items = decks.map(({bpm,track},side)=>({
      text:'AB'[side]+' · '+(track ? track.title : ${JSON.stringify(tr('Deck gol'))}),
      detail:settings.tempo && bpm ? bpm.toFixed(1)+' BPM' : ''
    }))
    // ${tr('Răspunsul apare în dreapta bibliotecii, în fila Extensii.')}
    return {items}
  })
}
`
  return {folder:'noctact-extensie',files:{'manifest.json':JSON.stringify(manifest,null,2)+'\n','index.js':code,
    'sdk.d.ts':readFileSync(join(__dirname,'../extension-sdk/index.d.ts'),'utf8')}}
}
module.exports = {toolTemplate}
