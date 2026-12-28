import { catalog, message, named, type Account, type Bridge, type Descriptor } from './model.ts'
import { tr } from '../language/translate.mjs'

export type Session = Descriptor & Account & {name:string,busy:boolean,notice:string}
const offline:Account = {connected:false,saved:false,error:''}

// The state of every account, shared by the library and the settings page.
export function createConnections(api?:Bridge,{again=30000,shown=5500}={}) {
  let sessions:Session[] = []
  let started = false
  let release = (_id:string)=>true
  const watchers = new Set<()=>void>()
  const retries = new Map<string,ReturnType<typeof setTimeout>>()
  const notices = new Map<string,ReturnType<typeof setTimeout>>()
  const find = (id?:string)=>sessions.find(session=>session.id===id)

  function set(next:Session[]) {
    sessions = named(next)
    watchers.forEach(run=>run())
  }
  function forget(id:string) {
    clearTimeout(retries.get(id))
    retries.delete(id)
  }
  function patch(id:string,change:Partial<Session>) {
    if (!find(id)) return
    set(sessions.map(session=>session.id===id ? {...session,...change} : session))
    // A saved account whose server is off is tried again until it answers.
    const {connected,saved} = find(id)!
    if (connected || !saved) forget(id)
    else if (!retries.has(id)) retries.set(id,setTimeout(()=>{
      retries.delete(id)
      void restore(id)
    },again))
  }
  function report(id:string,notice:string) {
    clearTimeout(notices.get(id))
    patch(id,{notice})
    notices.set(id,setTimeout(()=>patch(id,{notice:''}),shown))
  }
  async function restore(id:string) {
    if (!api || find(id)?.busy!==false) return
    patch(id,{busy:true})
    try {patch(id,await api.call(id,'restore'))}
    catch (e) {patch(id,{error:message(e)})}
    finally {patch(id,{busy:false})}
  }
  // Accounts appear and leave together with their extension, and a sign-in may ask for something.
  async function refresh() {
    if (!api) return
    const items = await api.list()
    const fresh = items.filter(({id})=>!find(id))
    sessions.filter(({id})=>!items.some(item=>item.id===id)).forEach(({id})=>forget(id))
    set(items.map(item=>{
      const old = find(item.id)
      return old ? {...old,step:item.step} : {...item,...offline,name:item.title,busy:false,notice:''}
    }))
    await Promise.all(fresh.map(({id})=>restore(id)))
  }
  // After a failed request the main process knows whether the session is still valid.
  async function verify(id:string) {
    const next:Account|undefined = await api?.call(id,'status').catch(()=>undefined)
    if (!next) return
    const {error:_,...state} = next
    patch(id,state)
    if (next.saved && !next.connected) await restore(id)
    else if (!next.connected) patch(id,{error:tr('Sesiunea a expirat. Conectează-te din nou.')})
  }
  async function login(id:string,server:string,user:string,password:string,remember:boolean) {
    if (!api || find(id)?.busy!==false) return
    patch(id,{busy:true,error:''})
    try {
      const next:Account = await api.call(id,'login',server,user,password,remember)
      patch(id,{label:undefined,auto:undefined,...next})
      if (remember && !next.saved) report(id,tr('Conectat doar pentru această sesiune. Sistemul nu oferă stocare criptată.'))
    } catch (e) {patch(id,{error:message(e)})}
    finally {patch(id,{busy:false,step:undefined})}
  }
  const playing = (id:string)=>patch(id,{error:tr('Pune pe pauză piesele {name} înainte de deconectare.',{name:find(id)?.name})})
  async function leave(id:string,gone=false) {
    if (!api) return
    if (!release(id)) return playing(id)
    patch(id,{busy:true,error:''})
    const confirmed = await (gone ? api.remove(id) : api.call(id,'logout')).catch(()=>false)
    const next:Account = await api.call(id,'status').catch(()=>offline)
    patch(id,{server:undefined,user:undefined,label:undefined,auto:undefined,...next})
    if (confirmed===false) report(id,tr('Deconectare locală. Serverul nu a confirmat închiderea sesiunii.'))
    patch(id,{busy:false})
  }
  async function add(provider:string) {
    if (!api) return
    try {
      await api.add(provider)
      await refresh()
    } catch (e) {
      const first = sessions.find(session=>session.provider===provider)
      if (first) patch(first.id,{error:message(e)})
    }
  }
  // Before a service is disabled, its tracks leave the decks. False when one of them is playing.
  const vacate = (provider:string)=>sessions.filter(session=>session.provider===provider).every(({id})=>release(id))
  async function start() {
    if (!api || started) return
    started = true
    api.onChange?.(()=>void refresh().catch(()=>{}))
    try {await refresh()} catch {started = false}
  }
  return {
    start,restore,verify,login,leave,find,add,vacate,
    answer:(id:string,value?:number)=>void api?.call(id,'answer',value).catch(()=>{}),
    cancel:(id:string)=>void api?.call(id,'cancel').catch(()=>{}),
    available:!!api,
    snapshot:()=>sessions,
    subscribe(run:()=>void) {
      watchers.add(run)
      return ()=>{watchers.delete(run)}
    },
    // The application decides whether the tracks of a source may leave the decks.
    guard(run:(id:string)=>boolean) {release = run},
    name:(id?:string)=>id ? find(id)?.name??id : tr('Local'),
    catalog:(id?:string)=>api && id ? catalog(api,id) : undefined
  }
}
export type Connections = ReturnType<typeof createConnections>
