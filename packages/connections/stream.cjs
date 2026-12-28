const {serve} = require('../audio/serve.cjs')
const {show} = require('./pictures.cjs')

// Passes the audio of one source to the player, with only the headers that playback needs.
async function stream(source,request,copies) {
  if (!source) return new Response(null,{status:404})
  try {
    const {pathname} = new URL(request.url)
    if (pathname.startsWith('/cover/')) return show(source.cover?.(pathname.slice(7)))
    const copy = request.method==='GET' ? await copies?.open(pathname.slice(1),request.signal) : undefined
    if (copy) return serve(copy.blob,copy.type,request)
    const remote = await source.audio(pathname.slice(1),request.method,request.headers.get('range'),request.signal)
    const headers = new Headers({'Access-Control-Allow-Origin':'*','Cache-Control':'no-store'})
    for (const key of ['content-length','content-range','accept-ranges','content-type']) {
      const value = remote.headers.get(key)
      if (value) headers.set(key,value)
    }
    if (![200,206].includes(remote.status)) {
      await remote.body?.cancel()
      headers.delete('content-length')
      return new Response(null,{status:remote.status,headers})
    }
    return new Response(remote.body,{status:remote.status,headers})
  } catch {return new Response(null,{status:502})}
}
module.exports = {stream}
