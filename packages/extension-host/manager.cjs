const { openStore } = require('./store.cjs')
const { readExtension,parse } = require('./manifest.cjs')
const { run } = require('./runner.cjs')
const { resident } = require('./resident.cjs')
const { view,events } = require('./grants.cjs')
const { fits,current,values } = require('./settings.cjs')
const { textsOf,localize } = require('./localize.cjs')
const { approval,approved } = require('./approval.cjs')
const { refuse } = require('./conflicts.cjs')
const { damaged } = require('./damaged.cjs')
const { result,file } = require('./result.cjs')
const { tr } = require('../language/translate.mjs')

const residents = 3
// Connections that work from the first start, like before they became extensions.
const usual = new Set(['dga.jellyfin'])

function manager(filename,bundled,sources,notify=()=>{}) {
  const db = openStore(filename)
  const packages = new Map(bundled.map(item=>[item.info.id,item]))
  const included = new Set(packages.keys())
  // Installed packages that this version cannot read. They stay in the list only to be removed.
  const broken = new Map()
  const running = new Map()
  // Extensions that listen to events: the open process, the last text and why it stopped.
  const open = new Map()
  for (const {id,manifest,source} of db.prepare('SELECT * FROM installed').all()) {
    if (included.has(id)) continue
    try {packages.set(id,parse(manifest,source))}
    catch (error) {broken.set(id,damaged(id,manifest,error))}
  }
  const grant = db.prepare('SELECT digest FROM enabled WHERE id=?')
  const revoke = db.prepare('DELETE FROM enabled WHERE id=?')
  const switched = db.prepare('SELECT active FROM switches WHERE id=?')
  // An included connection keeps its state after an update, because its code came with the application.
  function active(item) {
    const {info} = item
    if (info.language || info.theme) return true
    if (info.source && included.has(info.id)) return !!(switched.get(info.id)?.active??usual.has(info.id))
    return approved(item,included.has(info.id),grant.get(info.id)?.digest)
  }
  function toggle(id,on) {
    if (packages.get(id).info.source && included.has(id)) db.prepare('INSERT OR REPLACE INTO switches VALUES(?,?)').run(id,Number(on))
  }
  // The connections that may be used now, with the code that the application runs when it needs them.
  const connections = ()=>[...packages.values()].filter(item=>item.info.source && active(item))
    .map(item=>({id:item.info.id,name:item.info.name,...item.info.source,code:item.source,texts:()=>textsOf(item)}))
  const languages = ()=>[...packages.values()].filter(item=>item.texts)
    .map(({info,texts})=>({id:info.language.code,name:info.name,texts}))
  const themes = ()=>[...packages.values()].filter(item=>item.theme).map(({info,theme})=>({id:info.id,name:info.name,...theme}))
  const saved = db.prepare('SELECT key,value FROM settings WHERE id=?')
  const settings = ({info})=>current(info.settings,
    Object.fromEntries(saved.all(info.id).map(({key,value})=>[key,JSON.parse(value)])))
  function context(item,state,data) {
    const {permissions,settings:fields} = item.info
    return {...view(permissions,state,data),...(fields.length && {settings:values(settings(item))})}
  }
  const listens = item=>item.info.background || item.info.events.length>0
  function list() {
    const readable = Array.from(packages.values(),item=>{
      const {process,shown=null,problem=''} = open.get(item.info.id)??{}
      const info = localize(item), now = settings(item)
      return {...info,settings:info.settings.map((field,i)=>({...field,value:now[i].value})),enabled:active(item),bundled:included.has(item.info.id),running:!!process,shown,problem}
    })
    return [...readable,...broken.values()]
  }
  function start(item) {
    const {id} = item.info
    const entry = {shown:null,problem:''}
    // Only the current process may report, not one that was replaced meanwhile.
    const report = patch=>{
      if (open.get(id)!==entry) return
      Object.assign(entry,patch)
      notify()
    }
    open.set(id,entry)
    entry.process = resident(item.source,{
      texts:()=>textsOf(item),
      shown:value=>report({shown:result(value,item.info)}),
      stopped:problem=>report({problem,process:undefined})
    })
  }
  function stop(id) {
    const entry = open.get(id)
    open.delete(id)
    entry?.process?.stop()
  }
  function room(id) {
    const others = [...open].filter(([key,entry])=>key!==id && entry.process)
    if (others.length>=residents)
      throw Error(tr('Cel mult {count} extensii pot rula în fundal. Dezactivează una dintre ele.',{count:residents}))
  }
  function resume() {
    for (const item of packages.values()) {
      const count = [...open.values()].filter(entry=>entry.process).length
      if (listens(item) && active(item) && !open.has(item.info.id) && count<residents) start(item)
    }
  }
  async function install(folder) {
    const item = await readExtension(folder)
    const id = item.info.id
    refuse(item,[...packages.values()],broken.has(id))
    db.prepare('INSERT OR REPLACE INTO installed VALUES(?,?,?)').run(id,item.manifest,item.source)
    revoke.run(id)
    packages.set(id,item)
    return list()
  }
  function forget(id) {
    db.prepare('DELETE FROM installed WHERE id=?').run(id)
    db.prepare('DELETE FROM settings WHERE id=?').run(id)
  }
  function change(id,action) {
    if (broken.has(id) && action==='remove') {
      revoke.run(id)
      forget(id)
      broken.delete(id)
      return list()
    }
    const item = packages.get(id)
    if (!item) throw Error(tr('Extensie inexistentă.'))
    if (action==='enable' || action==='restart') {
      if (action==='restart' && !active(item)) throw Error(tr('Extensia nu este activată.'))
      if (listens(item)) room(id)
      db.prepare('INSERT OR REPLACE INTO enabled VALUES(?,?)').run(id,approval(item,included.has(id)))
      toggle(id,true)
      stop(id)
      if (listens(item)) start(item)
    } else if (action==='disable' || action==='remove') {
      if (action==='remove' && included.has(id)) throw Error(tr('Extensie inclusă.'))
      running.get(id)?.abort()
      stop(id)
      revoke.run(id)
      toggle(id,false)
      if (action==='remove') {
        forget(id)
        packages.delete(id)
      }
    } else throw Error(tr('Acțiune necunoscută.'))
    return list()
  }
  function configure(id,key,value) {
    const item = packages.get(id)
    const field = item?.info.settings.find(entry=>entry.id===key)
    if (!field || !fits(field,value)) throw Error(tr('Valoare nepotrivită pentru această setare.'))
    db.prepare('INSERT OR REPLACE INTO settings VALUES(?,?,?)').run(id,key,JSON.stringify(value))
    const now = values(settings(item))
    open.get(id)?.process?.event('settings.change',now,{settings:now})
    return list()
  }
  // The interface asks to write a file that an extension prepared. Only the application touches the disc.
  function prepare(id,save) {
    const item = packages.get(id)
    if (!item || !active(item)) throw Error(tr('Extensia nu este activată.'))
    return file(item.info,save)
  }
  function once(item,command,data,signal) {
    const process = resident(item.source,{texts:()=>textsOf(item)})
    signal.addEventListener('abort',process.stop,{once:true})
    return process.command(command,data).finally(process.stop)
  }
  async function execute(id,command,state) {
    const item = packages.get(id)
    if (!item || !active(item)) throw Error(tr('Extensia nu este activată.'))
    if (!item.info.commands.some(c=>c.id===command)) throw Error(tr('Comandă nedeclarată.'))
    if (running.has(id) || running.size>=3) throw Error(tr('Proces ocupat. Încearcă din nou.'))
    const {process} = open.get(id)??{}
    if (listens(item) && !process) throw Error(tr('Extensia este oprită. Apasă Repornește.'))
    const data = context(item,state,sources)
    const job = new AbortController()
    running.set(id,job)
    try {
      const answer = process ? process.command(command,data) :
        item.info.apiVersion===1 ? run(item.source,command,data,job.signal,textsOf(item)) : once(item,command,data,job.signal)
      return result(await answer,item.info,true)
    } finally { running.delete(id) }
  }
  // Each extension receives only the events it declared, with the fields its permissions allow.
  function emit(name,side,state) {
    if (!Object.hasOwn(events,name)) return
    for (const [id,{process}] of open) {
      const item = packages.get(id)
      if (!process || !item.info.events.includes(name)) continue
      const now = context(item,state)
      const about = name==='mixer.change' ? now.mixer : {deck:'AB'[side],...now.decks?.[side]}
      if (name==='mixer.change' || side===0 || side===1) process.event(name,about,now)
    }
  }
  function close() {
    running.forEach(job=>job.abort())
    for (const id of [...open.keys()]) stop(id)
    db.close()
  }
  return {list,connections,languages,themes,item:id=>packages.get(id),install,change,configure,prepare,execute,emit,resume,close}
}
module.exports = {manager}
