/** @param {import('../../packages/extension-sdk').DeckForge2} sdk */
function activate(sdk) {
  // Follows the track that is on its way out. An empty deck has no tempo, so the other one is used.
  function beats({decks,settings},side) {
    const bpm = decks[1-side].bpm ?? decks[side].bpm
    return bpm ? settings.beats*60000/bpm : null
  }
  const times = {fast:({settings})=>settings.fast,slow:({settings})=>settings.slow,beats}

  for (const [name,time] of Object.entries(times)) for (const side of [0,1]) {
    sdk.register(name+'-'+'ab'[side],context=>{
      const ms = time(context,side)
      if (!ms) return sdk.tr('Niciun BPM cunoscut încă. Încarcă o piesă sau folosește Rapid ori Lent.')
      return {mixer:{crossfader:side ? 1 : -1,ms:Math.min(120000,ms)}}
    })
  }
  sdk.register('stop',()=>({mixer:{stop:true}}))
}
