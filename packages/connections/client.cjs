const {randomUUID} = require('node:crypto')
const {address,approved} = require('./network.cjs')
const {rows,ownIds,lists,scope,valid} = require('./tracks.cjs')
const {secrets} = require('./secrets.cjs')
const {steps} = require('./steps.cjs')
const {transport} = require('./transport.cjs')
const {createPictures} = require('./pictures.cjs')
const {version} = require('../../package.json')
const { tr } = require('../language/translate.mjs')

const patience = 300000
const token = /^[a-zA-Z0-9._~+/=-]{1,2048}$/

// One account of a connection. The guest only describes requests, so it never sees passwords, tokens or audio.
function client({guest,source,name,fetch=globalThis.fetch,device=randomUUID(),open=()=>{},changed=()=>{}}) {
  let session, pending, search, scan
  const {hosts,features} = source
  const wire = transport({fetch,name,hosts,expired:state=>{if (state===session) session = undefined}})
  const lost = ()=>tr('Reconectează-te la {name}.',{name})
  const step = steps({hosts:source.open,open,changed})

  async function run(state,op,input,signal,asks=false) {
    const result = await guest.run(op,{device,version,...input},request=>
      asks && step.take(request,AbortSignal.any([state.controller.signal,signal])) || wire.perform(state,request,signal))
    if (typeof result?.error==='string')
      throw Object.assign(Error(result.error.slice(0,300)),result.expired===true && {code:'AUTH'})
    return result
  }
  function accept(state,result,saved={}) {
    if (pending!==state) throw Error(tr('Conectare anulată.'))
    const {server=state.base,userId,user,identity,label} = result??{}
    const key = state.secrets.value(result?.token)
    const refresh = result?.refresh && state.secrets.value(result.refresh)
    if (!valid(userId) || !key || !token.test(key) ||
        result.refresh && (!refresh || !token.test(refresh) || state.secrets.home(result.refresh)) ||
        server!==state.base && !approved(server,hosts)) throw Error(tr('Sesiune {name} invalidă.',{name}))
    const base = address(server)
    // A fresh set of marks: the password is forgotten here.
    const own = secrets()
    const home = state.secrets.home(result.token)
    const account = {server:base,userId,user:String(user??saved.user??'').slice(0,128),token:key,
      ...(!home && {away:true}),...(refresh && {refresh}),...(valid(identity) && {identity}),
      ...(typeof label==='string' && label && {label:label.slice(0,80)}),
      ...((saved.auto || base!==state.typed) && {auto:true})}
    const pictures = createPictures(place=>wire.send(session,place,
      AbortSignal.any([session.controller.signal,AbortSignal.timeout(15000)]),{headers:{Accept:'image/*'}}))
    session = {pictures,controller:state.controller,base,secrets:own,account,known:new Map(),id:randomUUID(),scope:scope(account),
      marks:{server:base,user:account.user,userId,identity:account.identity,label:account.label,
        token:own.hide(key,home),...(refresh && {refresh:own.hide(refresh,false)})}}
    return {server:base,user:account.user}
  }
  async function connect(server,action) {
    if (pending || session) throw Error(tr('Există deja o conexiune {name}.',{name}))
    const base = server ? address(server) : ''
    const state = {base,typed:base,controller:new AbortController(),secrets:secrets()}
    pending = state
    const limit = AbortSignal.timeout(patience)
    try {return await action(state,limit)}
    catch (error) {
      if (limit.aborted) throw Error(tr('Conectarea a durat prea mult. Încearcă din nou.'))
      throw state.controller.signal.aborted ? Error(tr('Conectare anulată.')) : error
    } finally {
      if (pending===state) pending = undefined
      step.clear()
    }
  }
  const login = (server='',user='',password='')=>{
    const typed = source.login.server==='none' ? '' : String(server).trim()
    if (source.login.server==='required' && !typed) return Promise.reject(Error(tr('Scrie adresa serverului.')))
    return connect(typed,async(state,limit)=>accept(state,await run(state,'login',{server:state.base,user:String(user).trim(),
      password:source.login.password ? state.secrets.hide(String(password),true) : ''},limit,true)))
  }
  // The server confirms a saved token before the session is used.
  const resume = saved=>connect(saved.server,async(state,limit)=>{
    const {server,user,userId,identity,label} = saved
    if (!valid(userId) || !saved.token || !token.test(saved.token)) throw Error(tr('Sesiune {name} invalidă.',{name}))
    return accept(state,await run(state,'resume',{account:{server,user,userId,identity,label,
      token:state.secrets.hide(saved.token,!saved.away),
      ...(saved.refresh && {refresh:state.secrets.hide(saved.refresh,false)})}},limit),saved)
  })
  async function catalog(state,op,input,signal) {
    const result = await run(state,op,{account:state.marks,...input},signal)
    const tracks = rows(state,result?.items)
    if (state!==session || !tracks) throw Error(tr('Catalog {name} indisponibil.',{name}))
    return {tracks,total:result.total}
  }
  async function list(query='',offset=0,order=null,related=false) {
    const state = session
    if (!state || !Number.isSafeInteger(offset) || offset<0) throw Error(lost())
    if (!related) search?.abort()
    const task = new AbortController()
    if (!related) search = task
    const by = source.orders.includes(order?.field) ? {field:order.field,desc:!!order.desc} : null
    const {tracks,total} = await catalog(state,'list',{query:String(query).trim().slice(0,200),offset,limit:100,order:by},task.signal)
    return {tracks,total:Number.isSafeInteger(total) && total>=0 ? total : offset+tracks.length}
  }
  // Finds the tracks of a saved session again, because their addresses change at every connection.
  async function recall(keys) {
    const state = session
    if (!state) throw Error(lost())
    const ids = ownIds(state,keys)
    const found = []
    for (let i=0;i<ids.length;i+=100) found.push(...(await catalog(state,'recall',{ids:ids.slice(i,i+100)})).tracks)
    return found
  }
  async function audio(id,method,range,signal) {
    const state = session
    const place = state?.known.get(id)
    if (!place || !['HEAD','GET'].includes(method)) return new Response(null,{status:404})
    if (range && !/^bytes=(?:\d+-\d*|-\d+)$/.test(range)) return new Response(null,{status:416})
    const headers = {Accept:'*/*','Accept-Encoding':'identity',...(range && {Range:range})}
    const response = await wire.send(state,place,AbortSignal.any([state.controller.signal,signal??AbortSignal.timeout(15000)]),{method,headers})
    if (response.status===401 && state===session) session = undefined
    return response
  }
  // The picture of a track, if the server has one.
  const cover = async id=>{
    const place = session?.known.get(id)?.cover
    return place && session.pictures(place)
  }
  // For Android, where the native side reads the sound and the pictures by itself. Never for the interface.
  function locate(id,cover) {
    const track = session?.known.get(id), place = cover ? track?.cover : track
    return place && wire.place(session,place)
  }
  // Closes local streams. The token stays valid on the server for the next start.
  function detach() {
    pending?.controller.abort()
    pending = undefined
    const state = session
    session = undefined
    state?.controller.abort()
    return state
  }
  async function logout() {
    const state = detach()
    if (!state) return
    try {
      const alone = {...state,controller:new AbortController()}
      return await run(alone,'logout',{account:state.marks},AbortSignal.timeout(3000))===true
    } catch {return false}
  }
  async function playlists(id) {
    scan?.abort()
    const state = session
    if (!state?.known.has(id)) throw Error(tr('Piesă indisponibilă.'))
    const task = scan = new AbortController()
    return lists(state,await run(state,'playlists',{account:state.marks,id:id.split('/')[1]},task.signal))
  }
  return {login,resume,detach,list,recall,audio,cover,locate,logout,step:step.view,answer:step.answer,
    cancel:()=>pending?.controller.abort(),
    // For the main process only. The renderer never receives the tokens.
    credentials:()=>session?.account,
    ...(features.includes('related') && {related:query=>list(query,0,null,true)}),
    ...(features.includes('playlists') && {playlists,cancelScan:()=>scan?.abort()})}
}
module.exports = {client}
