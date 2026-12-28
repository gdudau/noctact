const { tr } = require('../language/translate.mjs')

// The part of a manifest that describes a connection: what it can do and which addresses it may contact.
const orders = ['name','artist','album','duration']
const features = ['related','playlists']
const servers = ['required','optional','none']
const usual = {server:'required',user:true,password:true}
const pattern = /^(?:\*\.)?(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/

function names(value,allowed,what) {
  if (!Array.isArray(value) || new Set(value).size!==value.length || !value.every(name=>allowed.includes(name)))
    throw Error(tr('{what} invalide în descrierea conexiunii.',{what}))
  return [...value]
}
function hosts(value) {
  if (!Array.isArray(value) || value.length>8 || !value.every(host=>typeof host==='string' && host.length<=120 &&
      pattern.test(host) && (!host.startsWith('*.') || host.split('.').length>2)))
    throw Error(tr('Adrese invalide în descrierea conexiunii.'))
  return [...value]
}

// The short name is used in track ids and addresses. Our own packages keep it without a prefix.
function short(id) {
  const [owner,name] = id.split('.')
  const provider = owner==='dga' ? name : owner+'-'+name
  if (provider.length<2 || provider.length>32 || provider==='local') throw Error(tr('Identificatorul conexiunii este nepotrivit.'))
  return provider
}

function declareSource(manifest) {
  const {id,name,source} = manifest
  if (manifest.apiVersion!==2 || !source || typeof source!=='object') throw Error(tr('Lipsește descrierea conexiunii.'))
  if (name.length>30) throw Error(tr('Numele conexiunii este prea lung.'))
  if (['permissions','commands','events','settings'].some(key=>manifest[key]?.length) || manifest.background)
    throw Error(tr('O conexiune nu poate avea comenzi, evenimente, setări sau permisiuni de instrument.'))
  const login = {...usual,...source.login}
  if (!servers.includes(login.server) || typeof login.user!=='boolean' || typeof login.password!=='boolean')
    throw Error(tr('Autentificare invalidă în descrierea conexiunii.'))
  // The password goes only to the address that the person typed.
  if (login.password && login.server!=='required') throw Error(tr('Parola cere o adresă de server obligatorie.'))
  return {provider:short(id),orders:names(source.orders??[],orders,tr('Ordini')),
    features:names(source.features??[],features,tr('Funcții')),
    hosts:hosts(source.hosts??[]),open:hosts(source.open??[]),
    login:{server:login.server,user:login.user,password:login.password}}
}
module.exports = {declareSource,orders}
