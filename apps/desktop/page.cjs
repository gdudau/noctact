const {readFile} = require('node:fs/promises')
const {join,extname} = require('node:path')

// The interface has an address of its own. A page opened as file:// could read every file of the person.
const scheme = 'noctact'
const home = scheme+'://app/index.html'
const empty = scheme+'://app/empty.html'
const types = {html:'text/html; charset=utf-8',js:'text/javascript',mjs:'text/javascript',css:'text/css',json:'application/json',
  svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',webp:'image/webp',ico:'image/x-icon',woff2:'font/woff2',woff:'font/woff',wasm:'application/wasm'}
const refused = ()=>new Response(null,{status:404})

// Only plain names inside one folder. An encoded slash or two dots never reach the disk.
function place(folder,request) {
  const {host,pathname} = new URL(request.url)
  const parts = pathname.slice(1).split('/')
  if (host!=='app' || request.method!=='GET' || !parts.every(part=>/^[\w-][\w.-]*$/.test(part))) return
  return join(folder,...parts)
}
const page = folder=>async request=>{
  if (request.url===empty) return new Response('<!doctype html><title>NOCTACT</title>',{headers:{'Content-Type':types.html}})
  const path = place(folder,request)
  const type = path && types[extname(path).slice(1).toLowerCase()]
  if (!type) return refused()
  try {
    return new Response(await readFile(path),{headers:{'Content-Type':type,'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'}})
  } catch {return refused()}
}
module.exports = {scheme,home,empty,page}
