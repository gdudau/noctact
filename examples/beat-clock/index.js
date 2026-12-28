/** @param {import('../../packages/extension-sdk').DeckForge} sdk */
function activate(sdk) {
  sdk.register('duration',()=>{
    if (!sdk.decks) return sdk.tr('Lipsește permisiunea pentru deck-uri.')
    return sdk.decks.map(({bpm},i)=>{
      const prefix = i ? 'B · ' : 'A · '
      if (!bpm) return prefix+sdk.tr('BPM indisponibil')
      const seconds = 60/bpm
      return prefix+sdk.tr('{ms} ms / bătaie · {seconds} s / 32 bătăi',
        {ms:Math.round(seconds*1000),seconds:(32*seconds).toFixed(2)})
    }).join('\n')
  })
}
