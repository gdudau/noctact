const { tr } = require('../language/translate.mjs')
const { scope } = require('./tracks.cjs')

// Joins the live session with the saved account. Results never include the token.
function connection(source,store,taken=()=>false) {
  let error = ''
  function status() {
    const live = source.credentials()
    const known = store.load()
    const {server,user,label,auto} = live??known
    // The scope starts the stable keys of the tracks of this account.
    return {server,user,...(live && {scope:scope(live)}),...(label && {label}),...(auto && {auto}),connected:!!live,saved:known.saved,error,
      ...(source.step?.() && {step:source.step()})}
  }
  async function login(server,user,password,remember) {
    error = ''
    await source.login(server,user,password)
    if (taken(source.credentials())) {
      await source.logout()
      throw Error(tr('Acest server este deja conectat cu același utilizator.'))
    }
    await store.save(source.credentials(),!!remember)
    return status()
  }
  async function restore() {
    if (source.credentials()) return status()
    const saved = await store.unlock()
    if (source.credentials() || !saved.token) return status()
    error = ''
    try {
      await source.resume(saved)
      // The server may have been found at another address.
      const live = source.credentials()
      if (live && (live.server!==saved.server || live.token!==saved.token)) await store.save(live,true)
    } catch (reason) {
      error = reason.message
      if (reason.code==='AUTH') {
        store.drop()
        error = tr('Sesiunea a expirat. Conectează-te din nou.')
      }
    }
    return status()
  }
  async function logout() {
    error = ''
    store.drop()
    return source.logout()
  }
  async function forget() {
    const result = await logout()
    store.forget()
    return result
  }
  // A session that is not saved also ends on the server.
  async function leave() {
    if (source.credentials() && !store.load().saved) await source.logout()
    source.detach()
  }
  return {status,login,restore,logout,forget,leave}
}
module.exports = {connection}
