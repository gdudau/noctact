const { english } = require('../language/en/index.mjs')
const { tr } = require('../language/translate.mjs')
const { included } = require('./included.cjs')

const code = /^[a-z]{2,3}(?:-[A-Z]{2})?$/
const forms = ['zero','one','two','few','many','other']
// Characters that could hide or reverse a part of a text.
const hidden = /[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/
const longest = 1000

// Everything that a pack may translate, with the English text as a guide.
let all
const catalog = ()=>all ??= {...Object.assign({},...included.map(name=>
  require('../../extensions/'+name+'/manifest.json').translations?.en)),...english}

const slots = text=>new Set(text.match(/\{\w+\}/g))
const same = (a,b)=>a.size===b.size && [...a].every(slot=>b.has(slot))
const blank = value=>value==='' || !!value && typeof value==='object' && Object.values(value).every(text=>text==='')
const clean = text=>typeof text==='string' && text.trim() && text.length<=longest && !hidden.test(text)

function fits(key,value,model) {
  if (typeof model==='string') return clean(value) && same(slots(value),slots(key))
  if (!value || typeof value!=='object' || Array.isArray(value)) return false
  // A form for one thing may leave out the count, but no form can invent a value.
  const allowed = new Set([key,...Object.values(model)].flatMap(text=>[...slots(text)]))
  const used = Object.entries(value).filter(([,text])=>text!=='')
  return used.every(([form,text])=>forms.includes(form) && clean(text) && [...slots(text)].every(slot=>allowed.has(slot))) &&
    !!value.other && same(slots(value.other),slots(key))
}

// Keeps the good texts. The first wrong one is named at installation. A later update of the application only skips it.
function readTexts(source) {
  const data = JSON.parse(source)
  if (!data || typeof data!=='object' || Array.isArray(data)) throw Error(tr('Fișierul texts.json este invalid.'))
  const known = catalog()
  const texts = {}
  let wrong = '', unknown = 0
  for (const [key,value] of Object.entries(data)) {
    if (!Object.hasOwn(known,key)) unknown++
    else if (blank(value)) continue
    else if (fits(key,value,known[key])) texts[key] = typeof value==='string' ? value :
      Object.fromEntries(Object.entries(value).filter(([,text])=>text!==''))
    else wrong ||= key
  }
  return {texts,wrong,unknown}
}

function supported(id) {
  if (typeof id!=='string' || !code.test(id) || !Intl.PluralRules.supportedLocalesOf(id).length)
    throw Error(tr('Cod de limbă necunoscut. Folosește, de exemplu, fr sau pt-BR.'))
  const locale = new Intl.Locale(id)
  if ((locale.getTextInfo?.() ?? locale.textInfo)?.direction==='rtl')
    throw Error(tr('Limbile scrise de la dreapta la stânga nu sunt disponibile încă.'))
}

// A language has only texts: no code, permissions or process.
function declareLanguage(manifest,source) {
  if (manifest.apiVersion!==2 || manifest.main!==undefined ||
      ['permissions','commands','events','settings'].some(key=>manifest[key]?.length) || manifest.background)
    throw Error(tr('Un pachet de limbă poate conține doar texte.'))
  supported(manifest.language)
  const {texts,wrong,unknown} = readTexts(source)
  return {texts,wrong,language:{code:manifest.language,done:Object.keys(texts).length,total:Object.keys(catalog()).length,unknown}}
}

// The files for a translator: all texts, empty or already translated, and the same texts in English.
function template(item) {
  const id = item?.info.language.code
  const usual = id ? new Intl.PluralRules(id).resolvedOptions().pluralCategories : ['one','other']
  const done = item?.texts ?? {}
  const texts = Object.fromEntries(Object.entries(catalog()).map(([key,model])=>[key,typeof model==='string' ? done[key]??'' :
    {...Object.fromEntries(usual.map(form=>[form,''])),...done[key]}]))
  const manifest = item ? JSON.parse(item.manifest) : {apiVersion:2,kind:'language',id:'autor.limba',language:'xx',
    name:'Limba mea',version:'1.0.0',description:'NOCTACT în limba mea.'}
  const file = data=>JSON.stringify(data,null,2)+'\n'
  return {folder:'noctact-'+(id??'limba'),files:{'manifest.json':file(manifest),'texts.json':file(texts),'english.json':file(catalog())}}
}
module.exports = {declareLanguage,template,catalog}
