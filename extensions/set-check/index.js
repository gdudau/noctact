/** @param {import('../../packages/extension-sdk').DeckForge} sdk */
function activate(sdk) {
  sdk.register('tempo',()=>{
    if (!sdk.decks) return sdk.tr('Lipsește accesul la tempo.')
    const [a,b] = sdk.decks
    if (!a.bpm || !b.bpm) return sdk.tr('Încarcă două piese cu BPM detectat, apoi repetă comparația.')
    const percent = (a.bpm/b.bpm-1)*100
    const target = b.rate*a.bpm/b.bpm
    const hint = target<.84 || target>1.16
      ? sdk.tr('Potrivirea depășește intervalul de ±16% al deck-ului B.')
      : sdk.tr('Reglează TEMPO pe B la {tempo}% pentru a potrivi viteza.',{tempo:((target-1)*100).toFixed(2)})
    return 'A · '+a.bpm.toFixed(1)+' BPM   /   B · '+b.bpm.toFixed(1)+' BPM\n'+
      (Math.abs(percent)<.05 ? sdk.tr('Tempourile coincid.') : hint)
  })
  sdk.register('library',()=>{
    if (!sdk.library) return sdk.tr('Lipsește accesul la statistici.')
    const {tracks,playlists,cues,seconds,timed} = sdk.library
    const minutes = Math.floor(seconds/60)
    return sdk.tr('Piese · {tracks}    Playlisturi · {playlists}    Hot Cue · {cues}',{tracks,playlists,cues})+'\n'+
      sdk.tr('Durată totală ({timed}/{tracks}) · {hours} h {minutes} min',{timed,tracks,hours:Math.floor(minutes/60),minutes:minutes%60})
  })
}
