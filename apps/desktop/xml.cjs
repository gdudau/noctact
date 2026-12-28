// A small reader for the collections of other programs, which hold everything in attributes.
const tag = /<(\/?)([A-Z_][A-Z_\d]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g
const pair = /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g
const names = {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}
// Other work goes on between two parts of a large collection.
const part = 20000

function plain(text) {
  return text.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi,(whole,hex,dec,name)=>{
    if (name) return names[name.toLowerCase()]??whole
    const code = parseInt(hex??dec,hex ? 16 : 10)
    return code<=0x10FFFF ? String.fromCodePoint(code) : whole
  })
}
const attributes = text=>Object.fromEntries([...text.matchAll(pair)].map(([,name,a,b])=>[name,plain(a??b)]))

// An element without content is opened and closed at once.
async function scan(text,open,close) {
  let seen = 0
  for (const [,closing,name,body,empty] of text.matchAll(tag)) {
    if (++seen%part===0) await new Promise(setImmediate)
    if (!closing) open(name,attributes(body))
    if (closing || empty) close(name)
  }
}
const number = value=>value===undefined || value==='' ? NaN : Number(value)
const invalid = ()=>Object.assign(Error('INVALID'),{code:'INVALID'})
module.exports = {scan,number,invalid}
