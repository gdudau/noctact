/** @param {import('../../packages/extension-sdk').DeckForge2} sdk */
function activate(sdk) {
  const wheel = ['B','F#','C#','G#','D#','A#','F','C','G','D','A','E']
  const flats = {DB:'C#',EB:'D#',GB:'F#',AB:'G#',BB:'A#',CB:'B',FB:'E'}

  // Reads 8A as well as Am, A minor or F#m. The result is a Camelot position.
  function camelot(key) {
    const text = String(key??'').trim()
    const direct = /^(\d{1,2})\s*([AB])$/i.exec(text)
    if (direct) return +direct[1]>=1 && +direct[1]<=12 ? {n:+direct[1],minor:direct[2].toUpperCase()==='A'} : null
    const named = /^([A-G])([#♯b♭]?)\s*(m|min|minor|maj|major)?$/i.exec(text)
    if (!named) return null
    const minor = /^m(in(or)?)?$/i.test(named[3]??'') && named[3]!=='M'
    const raw = named[1].toUpperCase()+named[2].replace('♯','#').replace('♭','B').toUpperCase()
    const at = wheel.indexOf(flats[raw]??raw)
    if (at<0) return null
    // The relative minor of a major key sits three semitones lower, on the same number.
    return {n:minor ? (at+9)%12+1 : at+1,minor}
  }
  function fits(a,b) {
    if (!a || !b) return null
    const step = Math.min((a.n-b.n+12)%12,(b.n-a.n+12)%12)
    return a.minor===b.minor ? step<=1 : step===0
  }
  // Half and double tempo mix as well.
  const gap = (bpm,target)=>[1,2,.5].map(factor=>target/(bpm*factor)-1)
    .reduce((best,value)=>Math.abs(value)<Math.abs(best) ? value : best)

  const signed = value=>(value<0 ? '' : '+')+value.toFixed(1)+'%'

  function suggest(side) {
    return ({decks,tracks,settings})=>{
      const {reach,unknown,count} = settings
      const {bpm,track} = decks[side]
      if (!track) return sdk.tr('Încarcă o piesă pe deck-ul {deck}.',{deck:'AB'[side]})
      if (!bpm) return sdk.tr('BPM-ul piesei nu este cunoscut încă. Așteaptă analiza și încearcă din nou.')
      const key = camelot(track.key)
      const used = decks.map(deck=>deck.track?.title+'/'+deck.track?.artist)
      const list = tracks.filter(item=>item.bpm && !used.includes(item.title+'/'+item.artist))
        .map(item=>({item,change:gap(item.bpm,bpm)*100,match:fits(key,camelot(item.key))}))
        .filter(({change,match})=>Math.abs(change)<=reach && match!==false && (match || unknown))
        .sort((a,b)=>Number(b.match)-Number(a.match) || Math.abs(a.change)-Math.abs(b.change))
      const intro = sdk.tr('Pentru „{title}”',{title:track.title.slice(0,60)})+' · '+bpm.toFixed(1)+' BPM'+(track.key ? ' · '+track.key : '')
      if (!list.length) return intro+'\n'+sdk.tr('Nicio potrivire în ±{reach}%.',{reach})
      const items = list.slice(0,count).map(({item,change,match})=>({
        text:((item.artist ? item.artist+' – ' : '')+item.title).slice(0,120),
        detail:item.bpm.toFixed(1)+' BPM ('+signed(change)+') · '+(match ? item.key : sdk.tr('fără tonalitate')),
        track:item.id
      }))
      return {text:intro+(list.length>count ? '\n'+sdk.tr('Primele {count} din {total}.',{count,total:list.length}) : ''),items}
    }
  }
  sdk.register('a',suggest(0))
  sdk.register('b',suggest(1))
}
