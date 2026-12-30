const {rule,destination,outgoing,json} = require('./network.cjs')
const { tr } = require('../language/translate.mjs')

const methods = ['GET','POST','DELETE']

// Performs the requests that a connection describes. Only this module sees both the address and the secrets.
function transport({fetch,name,hosts,expired}) {
  // The real address and headers of a request.
  function place(state,request) {
    return {url:destination(request,state.base,hosts),
      headers:state.secrets.reveal(outgoing(request.headers),request.path!==undefined)}
  }
  async function send(state,request,signal,extra={}) {
    const home = request.path!==undefined
    const {url,headers} = place(state,request)
    const {method='GET',json:body} = request
    if (!methods.includes(method)) throw rule(tr('Conexiunea a cerut o metodă nepermisă.'))
    if (body!==undefined) headers['Content-Type'] = 'application/json'
    try {
      return await fetch(url,{method,redirect:'error',...extra,signal,
        headers:{Accept:'application/json',...headers,...extra.headers},
        ...(body!==undefined && {body:JSON.stringify(state.secrets.reveal(body,home))})})
    } catch {throw Error(tr('Conexiune {name} indisponibilă. Verifică serverul și certificatul.',{name}))}
  }
  async function perform(state,request,signal) {
    if (Array.isArray(request)) {
      if (request.length>16) throw rule(tr('Conexiunea a cerut prea multe adrese deodată.'))
      return Promise.all(request.map(item=>perform(state,item,signal)))
    }
    if (!request || typeof request!=='object') throw rule(tr('Conexiunea a trimis o cerere invalidă.'))
    const home = request.path!==undefined
    const limit = AbortSignal.timeout(Math.min(15000,Math.max(500,Number(request.timeout)||15000)))
    const all = AbortSignal.any([state.controller.signal,limit,...signal ? [signal] : []])
    const clean = data=>state.secrets.clean(data,home)
    if (!request.optional) {
      const response = await send(state,request,all)
      if (response.status===401 && home) expired(state)
      return clean(await json(response,name))
    }
    // The connection decides what an error means. Status 0 is a server that did not answer.
    let status = 0
    try {
      const response = await send(state,request,all)
      status = response.status
      return {ok:response.ok,status,data:clean(await json(response,name))}
    } catch (error) {
      if (all.aborted && !limit.aborted) throw error
      if (error.code==='RULE') throw error
      return {ok:false,status,data:null}
    }
  }
  return {send,perform,place}
}
module.exports = {transport}
