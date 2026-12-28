// The Romanian text is the key, so the code stays readable and a missing translation shows Romanian.
let language = 'ro'
let texts = {}
const watchers = new Set()

export const current = ()=>language
export function use(id,dictionary={}) {
  language = id
  texts = dictionary
  watchers.forEach(run=>run())
}
export function watch(run) {
  watchers.add(run)
  return ()=>{watchers.delete(run)}
}
const lookup = text=>Object.hasOwn(texts,text) && typeof texts[text]==='string' ? texts[text] : text
const slot = /\{(\w+)\}/g
const fill = (text,values)=>text.replace(slot,(all,name)=>Object.hasOwn(values,name) ? String(values[name]) : all)

export const tr = (text,values)=>values ? fill(lookup(text),values) : lookup(text)
// Marks a text that is translated later, when it is shown.
export const word = text=>text

// Pieces between the names in braces, for texts that contain keys or controls.
export function pieces(text,values) {
  return lookup(text).split(/(\{\w+\})/).map(part=>{
    const name = part.slice(1,-1)
    return part.startsWith('{') && Object.hasOwn(values,name) ? values[name] : part
  })
}

// Romanian needs three forms: o piesă, 2 piese, 20 de piese. The last one is the key.
// A language keeps its own forms under the key, for example {"one":"…","other":"…"}.
export function plural(count,one,few,other,values={}) {
  const all = {count,...values}
  const own = Object.hasOwn(texts,other) ? texts[other] : undefined
  if (own && typeof own==='object') return fill(own[new Intl.PluralRules(language).select(count)]??own.other??other,all)
  return fill({one,few,other}[new Intl.PluralRules('ro').select(count)],all)
}
