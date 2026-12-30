// The names under which programs write the tempo and the key.
const fields = ['bpm','tbpm','tempo','tmpo','initialkey','initial_key','initial key','key','tkey']

function musicTags(tags) {
  const tempo = Number((tags.bpm || tags.tbpm || tags.tempo || tags.tmpo || '').replace(',','.'))
  const key = tags.initialkey || tags.initial_key || tags.tkey || tags.key || tags['initial key']
  return {bpm:tempo>0 && tempo<1000 ? tempo : null, musicalKey:key?.slice(0,24)||null}
}
module.exports = {musicTags,fields}
