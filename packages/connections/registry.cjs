const { describe,calls } = require('./contract.cjs')
const { connection } = require('./account.cjs')
const { join } = require('node:path')
const { createCopies } = require('./copies.cjs')
const { stream } = require('./stream.cjs')
const { scope } = require('./tracks.cjs')
const { tr } = require('../language/translate.mjs')

// All accounts of all music sources behind one door. A track id starts with the id of its account.
// With a folder, their MP3 files are played from there.
function registry(providers=[],folder) {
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
    const copies = folder && createCopies(join(folder,info.id),(track,signal)=>source.audio(track,'GET',null,signal))
    const account = closing(connection(source,store,taken),copies)
    entries.set(info.id,{info,source,store,account,copies,calls:calls(info,account,source)})
  }
  // Nothing remains on the disk from an account that was closed.
  function closing(account,copies) {
    const ending = name=>(...args)=>{
      copies?.clear()
      return account[name](...args)
    }
    return {...account,logout:ending('logout'),forget:ending('forget'),leave:ending('leave')}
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
  // The analysis starts together with the player, and both wait for the same copy.
  async function sound({source,copies},id,signal) {
    const copy = await copies?.open(id,signal)
    return copy ? new Response(copy.original) : source.audio(id,'GET',null,signal)
  }
  // Undefined for local tracks.
  function audio(track,signal) {
    const at = track.indexOf(':')
    const entry = at>0 ? entries.get(track.slice(0,at)) : undefined
    return entry && sound(entry,track.slice(at+1),signal)
  }
  // For the background analysis, which must not push the tracks of the decks out of the copies.
  const flow = (id,track,signal)=>entries.get(id)?.source.audio(track,'GET',null,signal)
  const locate = (id,track,cover)=>entries.get(id)?.source.locate?.(track,cover)
  function respond(request) {
    const {source,copies} = entries.get(new URL(request.url).host)??{}
    return stream(source,request,copies)
  }
  const leave = ()=>Promise.all(Array.from(entries.values(),({account})=>account.leave()))
  providers.forEach(add)
  return {add,drop,has:id=>entries.has(id),list,call,audio,flow,locate,respond,leave}
}
module.exports = {registry}
