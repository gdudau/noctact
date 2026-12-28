const { createHash } = require('node:crypto')
const { first,second,events:known } = require('./grants.cjs')
const { declare } = require('./settings.cjs')
const { declareSource } = require('./sourceManifest.cjs')
const { declareLanguage } = require('./languagePack.cjs')
const { declareTheme } = require('./themePack.cjs')
const { translations } = require('./localize.cjs')
const { openPackage } = require('./folder.cjs')
const { tr } = require('../language/translate.mjs')

// The kind decides the format and the rules of a package. Permissions decide what it may reach.
const kinds = ['tool','source','language','theme']
// The kinds without code, with the file they keep instead.
const plain = {language:{file:'texts.json',limit:393216},theme:{file:'theme.json',limit:65536}}

const label = (s,max=80)=>typeof s==='string' && s.trim() && s.length<=max
function parse(manifest,source) {
  const m = JSON.parse(manifest)
  const kind = m.kind??'tool'
  if (![1,2].includes(m.apiVersion) || !Object.hasOwn(plain,kind) && m.main!=='index.js') throw Error(tr('SDK sau fișier principal incompatibil.'))
  if (!label(m.id) || !/^[a-z][a-z0-9-]*\.[a-z][a-z0-9-]*$/.test(m.id) ||
      !label(m.name) || !label(m.description,250) || !label(m.version,30) ||
      !/^\d+\.\d+\.\d+$/.test(m.version)) throw Error(tr('Identitate sau versiune invalidă.'))
  if (!kinds.includes(kind)) throw Error(tr('Categorie necunoscută.'))
  if (!source.trim()) throw Error(tr('Lipsește codul extensiei.'))
  const digest = createHash('sha256').update(JSON.stringify([manifest,source])).digest('hex')
  if (Object.hasOwn(plain,kind)) {
    const {id,name,description,version,apiVersion} = m
    const info = {id,kind,name,description,version,apiVersion,permissions:[],events:[],settings:[],commands:[],background:false}
    const kept = {manifest,source,digest,translations:{}}
    if (kind==='theme') {
      const {theme,wrong,about} = declareTheme(m,source)
      return {...kept,theme,wrong,info:{...info,theme:about}}
    }
    const {texts,wrong,language} = declareLanguage(m,source)
    return {...kept,texts,wrong,info:{...info,language}}
  }
  const grants = m.apiVersion===1 ? first : second
  const connection = kind==='source' ? declareSource(m) : undefined
  if (connection) Object.assign(m,{permissions:[],commands:[],events:[],settings:[]})
  if (!Array.isArray(m.permissions) || !m.permissions.every(p=>grants.includes(p)) ||
      new Set(m.permissions).size!==m.permissions.length) throw Error(tr('Permisiuni invalide.'))
  const events = m.apiVersion===2 ? m.events??[] : []
  if (!Array.isArray(events) || new Set(events).size!==events.length ||
      !events.every(name=>typeof name==='string' && Object.hasOwn(known,name))) throw Error(tr('Evenimente invalide.'))
  for (const name of events) if (!m.permissions.includes(known[name]))
    throw Error(tr('Evenimentul {name} cere permisiunea {permission}.',{name,permission:known[name]}))
  const background = m.apiVersion===2 && m.background===true
  if (!Array.isArray(m.commands) || !m.commands.length && !events.length && !connection || m.commands.length>8 ||
      !m.commands.every(c=>label(c?.id) && /^[a-z][a-z0-9-]*$/.test(c.id) && label(c.title)) ||
      new Set(m.commands.map(c=>c.id)).size!==m.commands.length) throw Error(tr('Comenzi invalide.'))
  const settings = m.apiVersion===2 ? declare(m.settings) : []
  const {id,name,description,version,permissions,commands,apiVersion}=m
  return {manifest,source,digest,translations:translations(m.translations),info:{id,kind,name,description,version,apiVersion,permissions,events,settings,background,
    ...(connection && {source:connection}),
    commands:commands.map(({id,title})=>({id,title}))}}
}

function kindOf(manifest) {
  try {return String(JSON.parse(manifest).kind)}
  catch {throw Error(tr('Fișierul manifest.json este invalid. Cere autorului o versiune corectată.'))}
}
async function readExtension(chosen) {
  const read = await openPackage(chosen)
  const manifest = await read('manifest.json',65536)
  const kind = kindOf(manifest)
  const {file,limit} = Object.hasOwn(plain,kind) ? plain[kind] : {file:'index.js',limit:65536}
  const source = await read(file,limit)
  if (source===undefined) throw Error(tr('Lipsește fișierul {file} de lângă manifest.json. Pachetul este incomplet.',{file}))
  const item = parse(manifest,source)
  if (item.wrong && item.theme) throw Error(tr('Culoare greșită: „{name}”. Folosește un nume din guide.json și o valoare ca #1f1033.',{name:item.wrong.slice(0,80)}))
  if (item.wrong) throw Error(tr('Traducere greșită pentru „{text}”. Păstrează valorile dintre acolade.',{text:item.wrong.slice(0,80)}))
  return item
}
module.exports = {readExtension,parse}
