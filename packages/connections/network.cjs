const {isIPv4} = require('node:net')
const { tr } = require('../language/translate.mjs')

const largest = 4*1024*1024
const forbidden = /^(?:host|cookie|connection|content-length|transfer-encoding|range|accept-encoding|proxy-.*|sec-.*)$/i

// A refused request is a fault of the connection, never an answer of the server.
const rule = text=>Object.assign(Error(text),{code:'RULE'})

function address(value) {
  let url
  try {url=new URL(value)} catch {throw Error(tr('Adresa serverului este invalidă.'))}
  const host = url.hostname
  const local = ['localhost','[::1]'].includes(host) ||
    isIPv4(host) && /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)
  if (url.username || url.password || url.search || url.hash ||
      !(url.protocol==='https:' || url.protocol==='http:' && local))
    throw Error(tr('Folosește HTTPS sau HTTP pe localhost ori o adresă IPv4 privată.'))
  return url.origin+url.pathname.replace(/\/+$/,'')
}

// Public addresses are limited to the ones declared in the manifest and approved by the person.
function approved(text,patterns) {
  let url
  try {url = new URL(text)} catch {return}
  const {hostname:host} = url
  const listed = patterns.some(name=>name.startsWith('*.') ? host.endsWith(name.slice(1)) : host===name)
  if (url.protocol==='https:' && !url.username && !url.password && listed) return url
}

function destination({path,url:full,query},base,hosts) {
  let url
  if (path!==undefined) {
    if (!base || typeof path!=='string' || !path.startsWith('/')) throw rule(tr('Conexiunea a cerut o adresă invalidă.'))
    url = new URL(base+path)
    const home = new URL(base+'/')
    if (url.origin!==home.origin || !url.pathname.startsWith(home.pathname)) throw rule(tr('Conexiunea a ieșit de pe serverul ales.'))
  } else url = approved(full,hosts)
  if (!url) throw rule(tr('Conexiunea a cerut o adresă nedeclarată.'))
  // Some servers read "+" literally, so spaces are written as %20. The order of the pairs is kept.
  const pairs = query && new URLSearchParams(query).toString().replaceAll('+','%20')
  if (pairs) url.search += (url.search ? '&' : '')+pairs
  if (/§|%C2%A7/i.test(url.href)) throw rule(tr('Un secret nu poate fi trimis în adresă.'))
  return url.href
}

function outgoing(headers={}) {
  const entries = Object.entries(headers)
  if (entries.length>20 || entries.some(([name,value])=>forbidden.test(name) || typeof value!=='string'))
    throw rule(tr('Conexiunea a cerut antete nepermise.'))
  return Object.fromEntries(entries)
}

async function json(response,name) {
  if (!response.ok) {
    await response.body?.cancel()
    if ([401,403].includes(response.status)) throw Object.assign(
      Error(tr('Acces refuzat. Verifică contul și reconectează-te.')),{code:response.status===401?'AUTH':'ACCESS'})
    throw Error(tr('{name} a răspuns cu HTTP {status}. Verifică adresa.',{name,status:response.status}))
  }
  try {
    let length = 0, text = ''
    const decoder = new TextDecoder()
    for await (const chunk of response.body??[]) {
      length += chunk.length
      if (length>largest) throw Error()
      text += decoder.decode(chunk,{stream:true})
    }
    return length ? JSON.parse(text+decoder.decode()) : null
  } catch {throw Error(tr('Răspuns {name} invalid. Verifică adresa serverului.',{name}))}
}
module.exports = {rule,address,approved,destination,outgoing,json}
