const { describe,calls } = require('./contract.cjs')
const { connection } = require('./account.cjs')
const { stream } = require('./stream.cjs')
const { scope } = require('./tracks.cjs')
const { tr } = require('../language/translate.mjs')

// All accounts of all music sources behind one door. A track id starts with the id of its account.
function registry(providers=[]) {
  const entries = new Map()
  function add({store,...provider}) {
    const info = describe(provider)
    if (entries.has(info.id)) throw Error(tr('Conexiunea {info} există deja.',{info:info.id}))
    const {source} = provider
    // The same server with the same user is one account, even if its session is closed now.
    const taken = mine=>[...entries.values()].some(other=>{
      const saved = other.info.id!==info.id && other.info.provider===info.provider && (other.source.credentials()??other.store.load())
      return saved && saved.userId && scope(saved)===scope(mine)
    })
    const account = connection(source,store,taken)
    entries.set(info.id,{info,source,store,account,calls:calls(info,account,source)})
  }
  // Closes an account without forgetting it.
  function drop(id) {
    const left = entries.get(id)?.account.leave()
    entries.delete(id)
    return left
  }
  const list = ()=>Array.from(entries.values(),({info,account})=>({...info,...account.status()}))
  function call(id,method,...args) {
    const run = entries.get(id)?.calls.get(method)
    if (!run) throw Error(tr('Conexiune sau cerere necunoscută.'))
    return run(...args)
  }
  // Undefined for local tracks.
  function audio(track,signal) {
    const at = track.indexOf(':')
    const entry = at>0 ? entries.get(track.slice(0,at)) : undefined
    return entry?.source.audio(track.slice(at+1),'GET',null,signal)
  }
  const respond = request=>stream(entries.get(new URL(request.url).host)?.source,request)
  const leave = ()=>Promise.all(Array.from(entries.values(),({account})=>account.leave()))
  providers.forEach(add)
  return {add,drop,has:id=>entries.has(id),list,call,audio,respond,leave}
}
module.exports = {registry}
