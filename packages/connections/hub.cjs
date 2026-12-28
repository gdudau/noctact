const { registry } = require('./registry.cjs')
const { erase:clean } = require('./copies.cjs')
const { slots } = require('./slots.cjs')
const { client } = require('./client.cjs')
const { guest } = require('./guest.cjs')
const { tr } = require('../language/translate.mjs')

// Turns the active connection packages into accounts. One process serves all accounts of a service.
function hub({read,write,store,open,changed=()=>{},fetch=globalThis.fetch,start=guest,folder}) {
  if (folder) clean(folder)
  const accounts = registry([],folder)
  const places = slots(read,write)
  const services = new Map()
  function attach(service,id) {
    const {provider,name,orders,login} = service
    const saved = store(id)
    const source = client({guest:service.guest,source:service,name,fetch,device:saved.device(),open,changed})
    accounts.add({id,provider,name,orders,login,source,store:saved})
  }
  function close({provider,guest}) {
    services.delete(provider)
    void Promise.all(places.list(provider).map(accounts.drop)).finally(guest.stop)
  }
  // Follows the extensions: new services appear, disabled ones leave but keep their accounts.
  function sync(packages) {
    for (const service of [...services.values()]) {
      const same = packages.find(item=>item.provider===service.provider)
      if (same?.code!==service.code) close(service)
    }
    for (const item of packages) {
      if (services.has(item.provider)) continue
      const service = {...item,guest:start(item.code,{texts:item.texts})}
      services.set(item.provider,service)
      places.list(item.provider).forEach(id=>attach(service,id))
    }
    changed()
  }
  function add(provider) {
    const service = services.get(provider)
    if (!service) throw Error(tr('Conexiune inactivă.'))
    const id = places.add(provider)
    attach(service,id)
    changed()
    return id
  }
  // The last place of a service stays, empty, so there is always somewhere to sign in.
  async function remove(id) {
    const {provider} = accounts.list().find(item=>item.id===id)??{}
    if (!provider) throw Error(tr('Conexiune sau cerere necunoscută.'))
    const confirmed = await accounts.call(id,'forget')
    if (places.list(provider).length>1) {
      accounts.drop(id)
      places.remove(provider,id)
      store(id).erase()
    }
    changed()
    return confirmed
  }
  // An uninstalled service: its sessions are closed on the servers, then every trace is deleted.
  async function erase(provider) {
    const live = places.list(provider).filter(accounts.has)
    await Promise.all(live.map(id=>accounts.call(id,'forget')))
    if (services.has(provider)) close(services.get(provider))
    for (const id of places.list(provider)) store(id).erase()
    places.clear(provider)
  }
  async function stop() {
    await accounts.leave()
    services.forEach(service=>service.guest.stop())
    if (folder) clean(folder)
  }
  return {...accounts,sync,add,remove,erase,stop}
}
module.exports = {hub}
