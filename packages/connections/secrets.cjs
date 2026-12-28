const {rule} = require('./network.cjs')
const { tr } = require('../language/translate.mjs')

// Passwords and tokens stay here. A connection works with marks that mean nothing outside this account.
const mark = /§\d+§/g
const sensitive = /(?:token|password|secret)$/i
const safe = /^[\x21-\x7e]{1,4096}$/

function secrets() {
  const kept = new Map()
  let last = 0
  // A secret of the server ("home") is never sent to another address.
  function hide(value,home) {
    for (const [name,entry] of kept) if (entry.value===value) return name
    const name = '§'+(++last)+'§'
    kept.set(name,{value,home})
    return name
  }
  function reveal(value,home) {
    if (typeof value==='string') return value.replace(mark,name=>{
      const entry = kept.get(name)
      if (!entry || entry.home && !home) throw rule(tr('Conexiunea a cerut un secret care nu îi aparține.'))
      return entry.value
    })
    if (Array.isArray(value)) return value.map(item=>reveal(item,home))
    if (value && typeof value==='object')
      return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,reveal(item,home)]))
    return value
  }
  // Answers reach the connection only after tokens are replaced, wherever they appear.
  function clean(data,home) {
    const collect = value=>{
      if (!value || typeof value!=='object') return value
      if (Array.isArray(value)) return value.map(collect)
      return Object.fromEntries(Object.entries(value).map(([key,item])=>
        [key,typeof item==='string' && item && sensitive.test(key) ? hide(item,home) : collect(item)]))
    }
    let text = JSON.stringify(collect(data))
    // Short values would also match ordinary words, so outside their own field only longer ones are replaced.
    for (const [name,{value}] of kept)
      if (value.length>5) text = text.replaceAll(JSON.stringify(value).slice(1,-1),name)
    return JSON.parse(text)
  }
  // Exactly one mark, as returned by a sign-in.
  const value = name=>typeof name==='string' && kept.has(name) && safe.test(kept.get(name).value) ? kept.get(name).value : undefined
  const home = name=>kept.get(name)?.home!==false
  return {hide,reveal,clean,value,home}
}
module.exports = {secrets}
