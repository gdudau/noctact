const { tr } = require('../language/translate.mjs')

// What a music source must offer. The rest of the application knows only this, never the service itself.
const needed = ['login','resume','credentials','detach','logout','list','recall','audio']
const extras = {related:['related'],playlists:['playlists','cancelScan']}
const orders = ['name','artist','album','duration']
const form = {server:'required',user:true,password:true}

function describe({id,provider=id,name,orders:sorted=[],login=form,source}) {
  // The id is also the host in deckmedia:// addresses and the prefix of track ids. Further accounts end in .n2, .n3…
  if (typeof id!=='string' || !/^[a-z][a-z0-9-]{1,39}(?:\.n\d{1,2})?$/.test(id) || id==='local') throw Error(tr('Identificator de conexiune invalid.'))
  if (typeof name!=='string' || !name.trim() || name.length>40) throw Error(tr('Nume de conexiune invalid.'))
  const missing = needed.find(method=>typeof source?.[method]!=='function')
  if (missing) throw Error(tr('Conexiunea {name} nu oferă {missing}.',{name,missing}))
  if (!sorted.every(field=>orders.includes(field))) throw Error(tr('Ordine necunoscută în conexiunea {name}.',{name}))
  const has = feature=>extras[feature].every(method=>typeof source[method]==='function')
  return {id,provider,title:name,orders:[...sorted],login,related:has('related'),playlists:has('playlists')}
}

// The requests that the interface may send. Everything else stays in the main process.
function calls(info,account,source) {
  const {status,login,restore,logout,forget} = account
  return new Map(Object.entries({status,login,restore,logout,forget,list:source.list,recall:source.recall,
    ...(source.answer && {answer:source.answer,cancel:source.cancel}),
    ...(info.related && {related:source.related}),
    ...(info.playlists && {playlists:source.playlists,cancelScan:source.cancelScan})}))
}
module.exports = {describe,calls}
