const { tr } = require('../language/translate.mjs')

// What each permission opens. Everything else stays in the application.
const first = ['library:stats','decks:read']
const second = [...first,'decks:track','library:read','mixer:read','tracks:offer','file:save','mixer:control']
const events = {
  'deck.load':'decks:track','deck.play':'decks:track','deck.pause':'decks:track',
  'deck.tempo':'decks:read','mixer.change':'mixer:read'
}

const text = value=>typeof value==='string' ? value.slice(0,300) : null
const positive = value=>Number.isFinite(value) && value>0 ? value : null
const within = (value,min,max,usual)=>Number.isFinite(value) ? Math.min(max,Math.max(min,value)) : usual

function song(track) {
  if (!track) return null
  const {title,artist,album,key} = track
  return {title:text(title)??'',artist:text(artist),album:text(album),key:text(key)}
}
function deck(value,allowed) {
  const {bpm,rate,playing,position,duration,track} = value??{}
  return {
    ...(allowed('decks:read') && {bpm:positive(bpm),rate:positive(rate)??1}),
    ...(allowed('decks:track') && {playing:playing===true,position:within(position,0,1e6,0),
      duration:positive(duration),track:song(track)})
  }
}

// Builds fresh objects from known fields, so a new field in the interface is never sent by accident.
function view(permissions,state,sources) {
  const allowed = name=>permissions.includes(name)
  const data = {}
  if (allowed('decks:read') || allowed('decks:track')) {
    if (!Array.isArray(state?.decks) || state.decks.length!==2) throw Error(tr('Deck-uri invalide.'))
    data.decks = state.decks.map(item=>deck(item,allowed))
  }
  if (allowed('mixer:read')) {
    const {crossfader,volumes,master} = state?.mixer??{}
    data.mixer = {crossfader:within(crossfader,-1,1,0),
      volumes:[0,1].map(i=>within(volumes?.[i],0,100,0)),master:within(master,0,100,0)}
  }
  // The library is large, so it is only read for commands.
  if (sources && allowed('library:stats')) data.library = sources.stats()
  if (sources && allowed('library:read')) data.tracks = sources.tracks()
  return data
}
module.exports = {first,second,events,view}
