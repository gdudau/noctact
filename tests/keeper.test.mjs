import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { isIPv4 as real } from 'node:net'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'

// Conexiunile se încarcă aici ca în aplicația Android: aceleași module, cu fișierele, rețeaua și cheile imitate.
const own = name=>({url:new URL('../packages/android/'+name,import.meta.url).href,format:'module-typescript',shortCircuit:true})
const swaps = {'node:fs':'keeper/files.ts','node:crypto':'keeper/crypto.ts','node:net':'keeper/net.ts','node:path':'path.ts',
  './copies.cjs':'keeper/copies.ts','../extension-host/resident.cjs':'keeper/resident.ts'}
registerHooks({resolve(name,context,next) {
  return context.parentURL?.endsWith('.cjs') && Object.hasOwn(swaps,name) ? own(swaps[name]) : next(name,context)
}})

const manifest = name=>JSON.parse(readFileSync(new URL('../extensions/'+name+'/manifest.json',import.meta.url),'utf8'))
const token = 'only-in-the-keeper', user = 'a'.repeat(32), song = 'b'.repeat(32)
const {services,resident} = await import('../packages/android/keeper/resident.ts')
const {createKeeper} = await import('../packages/android/keeper/keeper.ts')
const {listen,send} = await import('../packages/android/keeper/http.ts')
for (const name of ['jellyfin','plex']) services.set(name,
  Function(readFileSync(new URL('../extensions/'+name+'/index.js',import.meta.url),'utf8')+'\nreturn activate')())
listen()

const value = data=>JSON.stringify({value:data})
function device(answer,files = new Map()) {
  const log = {files,sent:[],cleared:[],stopped:[],replies:new Map(),opened:[]}
  globalThis.noctactKeeper = {
    changed() {},open:url=>log.opened.push(url),clear:account=>log.cleared.push(account),stop:id=>log.stopped.push(id),
    reply(id,text) {
      log.replies.get(id)(JSON.parse(text))
    },
    http(id,text) {
      const request = JSON.parse(text)
      log.sent.push(request)
      const found = answer(request)
      if (found) setTimeout(()=>globalThis.noctactHttp(id,found))
    },
    hash:text=>createHash('sha256').update(text).digest('hex'),
    load:name=>files.has(name) ? value(files.get(name)) : JSON.stringify({error:'ENOENT'}),
    save:(name,text)=>(files.set(name,text),value(true)),
    move(from,to) {
      files.set(to,files.get(from))
      files.delete(from)
      return value(true)
    },
    erase:name=>value(files.delete(name)),
    seal:text=>value('sealed:'+Buffer.from(text).toString('base64')),
    unseal:text=>value(Buffer.from(text.slice(7),'base64').toString())
  }
  const keeper = createKeeper(['jellyfin','plex'].map(manifest))
  let last = 0
  log.ask = (channel,...args)=>new Promise((done,fail)=>{
    const id = ++last
    log.replies.set(id,({value,error})=>error===undefined ? done(value) : fail(Error(error)))
    void keeper(id,channel,args)
  })
  return log
}
const json = (data,status=200)=>({value:{status,text:data===undefined ? '' : JSON.stringify(data)}})
function jellyfin({url}) {
  if (url.endsWith('AuthenticateByName')) return json({User:{Id:user},AccessToken:token})
  if (url.endsWith('/Sessions/Logout')) return json(undefined,204)
  if (url.endsWith('/Users/'+user)) return json({Id:user})
  return json({TotalRecordCount:1,Items:[{Id:song,Name:'Ăla',Type:'Audio',RunTimeTicks:3e7,ImageTags:{Primary:'t1'}}]})
}
const home = 'http://192.168.1.5:8096'

test('pe Android un cont Jellyfin se conectează, se salvează criptat și revine la pornire',async()=>{
  const first = device(jellyfin)
  assert.deepEqual((await first.ask('list')).map(item=>item.id),['jellyfin','plex'])
  const status = await first.ask('call','jellyfin','login',home,'DJ','parolă',true)
  assert.deepEqual([status.connected,status.saved],[true,true])
  assert.match(first.sent[0].headers.Authorization,/Device="Android"/)
  assert.deepEqual(JSON.parse(first.sent[0].body),{Username:'DJ',Pw:'parolă'})
  const page = await first.ask('call','jellyfin','list','',0,null)
  assert.equal(page.tracks[0].name,'Ăla')
  const saved = [...first.files.values()].join()
  // Interfața și fișierele nu conțin nici tokenul, nici parola.
  for (const text of [JSON.stringify([status,page]),saved]) assert.ok(!text.includes(token) && !text.includes('parolă'))
  const second = device(jellyfin,first.files)
  assert.equal((await second.ask('call','jellyfin','restore')).connected,true)
})

test('partea nativă primește adresa reală a sunetului și a coperții, iar deconectarea șterge copiile',async()=>{
  const log = device(jellyfin)
  await log.ask('call','jellyfin','login',home,'DJ','x',true)
  const {id} = (await log.ask('call','jellyfin','list','',0,null)).tracks[0]
  const sound = await log.ask('locate','jellyfin',id,false), cover = await log.ask('locate','jellyfin',id,true)
  assert.equal(sound.url,home+'/Audio/'+song+'/stream?Static=true')
  assert.ok(sound.headers.Authorization.includes(token))
  assert.ok(cover.url.startsWith(home+'/Items/'+song+'/Images/Primary?'))
  assert.equal(await log.ask('locate','jellyfin','x/y',false),undefined)
  // Interfața nu poate cere adresa: canalul acesta aparține părții native.
  await assert.rejects(log.ask('call','jellyfin','locate',id))
  assert.equal(await log.ask('call','jellyfin','logout'),true)
  assert.ok(log.cleared.includes('jellyfin'))
  assert.equal(await log.ask('locate','jellyfin',id,false),undefined)
  assert.ok(!log.files.get('connection.jellyfin.json').includes('sealed:'))
})

test('Plex deschide pagina de autentificare și poate fi anulat',async()=>{
  const log = device(({url})=>url.includes('/pins') ? json(url.includes('/pins?') ? {id:7,code:'abc'} : {}) : json({}))
  const signing = log.ask('call','plex','login','','','',true)
  signing.catch(()=>{})
  while (!log.opened.length) await new Promise(done=>setTimeout(done,5))
  assert.ok(log.opened[0].startsWith('https://app.plex.tv/auth#?'))
  assert.equal((await log.ask('list')).find(({id})=>id==='plex').step.page,true)
  await log.ask('call','plex','cancel')
  await assert.rejects(signing)
})

test('o cerere abandonată este oprită și în Android, iar o eroare de rețea ajunge la conexiune',async()=>{
  const log = device(()=>undefined)
  const job = new AbortController(), asked = send('https://a.test',{signal:job.signal})
  job.abort()
  await assert.rejects(asked)
  assert.equal(log.stopped.length,1)
  const broken = device(()=>({error:'failed'}))
  await assert.rejects(broken.ask('call','jellyfin','login',home,'DJ','x',true),/Jellyfin/)
})

test('o conexiune defectă primește o eroare obișnuită',async()=>{
  services.set('stricat',sdk=>sdk.source({*list() {throw Error('intern')}}))
  await assert.rejects(resident('stricat').ask('begin','1',{op:'list',input:{}}),error=>error.message!=='intern')
})

test('adresele IPv4 se recunosc ca în Node',async()=>{
  const {isIPv4} = await import('../packages/android/keeper/net.ts')
  for (const host of ['192.168.1.5','256.1.1.1','1.2.3','a.b.c.d','10.0.0.1','example.test'])
    assert.equal(isIPv4(host),real(host),host)
})
