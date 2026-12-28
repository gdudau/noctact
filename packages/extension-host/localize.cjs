const { current,tr } = require('../language/translate.mjs')

const language = /^[a-z]{2,3}(?:-[A-Z]{2})?$/

// Optional texts of an extension: {"en":{"source text":"translated text"}}.
function translations(value={}) {
  const fits = texts=>texts && typeof texts==='object' && !Array.isArray(texts) && Object.entries(texts).length<=200 &&
    Object.entries(texts).every(([key,text])=>key.length<=500 && typeof text==='string' && text.trim() && text.length<=500)
  if (!value || typeof value!=='object' || Array.isArray(value) || Object.keys(value).length>40 ||
      !Object.entries(value).every(([id,texts])=>language.test(id) && fits(texts))) throw Error(tr('Traduceri invalide în extensie.'))
  return value
}
// A language pack also knows the texts of the included extensions. The extension's own translation comes first.
function textsOf({translations:all}) {
  const own = Object.hasOwn(all,current()) ? all[current()] : {}
  const shared = Object.keys(all.en??{}).map(key=>[key,tr(key)]).filter(([key,text])=>text!==key)
  return {...Object.fromEntries(shared),...own}
}

// The labels of the manifest in the language of the interface. Ids and values stay the same.
function localize(item) {
  const texts = textsOf(item)
  const say = text=>Object.hasOwn(texts,text) ? texts[text] : text
  const titled = entry=>({...entry,title:say(entry.title)})
  const {info} = item
  return {...info,name:say(info.name),description:say(info.description),commands:info.commands.map(titled),
    settings:info.settings.map(field=>({...titled(field),...(field.options && {options:field.options.map(titled)})}))}
}
module.exports = {translations,textsOf,localize}
