import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync,statSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {service} from './helpers/source.mjs'
import {accounts,systemVault} from '../apps/desktop/accounts.cjs'
import {connection} from '../packages/connections/account.cjs'

const {client}=await service('jellyfin')
const server='https://media.example.test'
const token='secret-token'
const user='a'.repeat(32)
const vault=(on=true)=>({available:async ()=>on,
  encrypt:async text=>Buffer.from(text).reverse().toString('base64'),
  decrypt:async text=>({text:Buffer.from(text,'base64').reverse().toString(),stale:false})})

function setup(t,box=vault()) {
  const folder=mkdtempSync(join(tmpdir(),'deckforge-account-'))
  t.after(()=>rmSync(folder,{recursive:true,force:true}))
  const file=join(folder,'jellyfin.json')
  const state={calls:[],reply:()=>undefined}
  // Each start creates a new client over the same file, like a restarted application.
  const start=()=>{
    const store=accounts(file,box)
    return connection(client(async (url,options)=>{
      state.calls.push({url,...options})
      const reply=state.reply(url)
      if (reply) return reply
      if (url.endsWith('AuthenticateByName')) return Response.json({User:{Id:user},AccessToken:token})
      if (url.endsWith('/Users/'+user)) return Response.json({Id:user})
      return new Response(null,{status:204})
    },store.device()),store)
  }
  return {start,state,file}
}
const revoked=calls=>calls.some(call=>call.url.endsWith('/Sessions/Logout'))

test('sesiunea Jellyfin supraviețuiește repornirii fără parolă pe disc',async t=>{
  const {start,state,file}=setup(t)
  const first=start()
  const account=await first.login(server,'DJ','parola',true)
  assert.match(account.scope,/^[0-9a-f]{64}$/)
  assert.deepEqual(account,{server,user:'DJ',scope:account.scope,connected:true,saved:true,error:''})
  const raw=readFileSync(file,'utf8')
  assert.ok(!raw.includes('parola') && !raw.includes(token))
  if (process.platform!=='win32') assert.equal(statSync(file).mode&0o777,0o600)
  first.leave()
  assert.ok(!revoked(state.calls))
  const next=await start().restore()
  assert.ok(next.connected && next.saved)
  assert.ok(!JSON.stringify(next).includes(token))
  const id=call=>call.headers.Authorization.match(/DeviceId="([^"]+)"/)[1]
  assert.equal(id(state.calls[0]),id(state.calls.at(-1)))
})

test('serverul oprit păstrează contul, iar sesiunea expirată cere doar parola',async t=>{
  const {start,state}=setup(t)
  const first=start()
  await first.login(server,'DJ','parola',true)
  first.leave()
  const next=start()
  state.reply=()=>{throw Error('offline')}
  const offline=await next.restore()
  assert.ok(!offline.connected && offline.saved && offline.error)
  state.reply=()=>undefined
  assert.ok((await next.restore()).connected)
  next.leave()
  state.reply=()=>new Response(null,{status:401})
  const expired=await start().restore()
  assert.ok(!expired.connected && !expired.saved)
  assert.match(expired.error,/expirat/)
  assert.deepEqual([expired.server,expired.user],[server,'DJ'])
})

test('deconectarea păstrează adresa, iar uitarea serverului o șterge',async t=>{
  const {start,state}=setup(t)
  const session=start()
  await session.login(server,'DJ','parola',true)
  assert.equal(await session.logout(),true)
  assert.ok(revoked(state.calls))
  assert.equal(session.status().server,server)
  assert.equal((await start().restore()).connected,false)
  await session.forget()
  assert.equal(session.status().server,undefined)
})

test('fără stocare criptată sau fără acord tokenul nu ajunge pe disc',async t=>{
  for (const [box,remember] of [[vault(false),true],[vault(),false]]) {
    const {start,state,file}=setup(t,box)
    const session=start()
    const account=await session.login(server,'DJ','parola',remember)
    assert.ok(account.connected && !account.saved)
    assert.equal(JSON.parse(readFileSync(file,'utf8')).token,undefined)
    await session.leave()
    assert.ok(revoked(state.calls))
    assert.equal((await start().restore()).connected,false)
  }
})

// Like Electron on Linux: v11 is protected by the keyring, v10 is not.
function storage({known='v11',fresh='v11',backend='kwallet6'}={}) {
  const calls=[]
  const seal=(mark,text)=>Buffer.from(mark+text)
  return {calls,getSelectedStorageBackend:()=>backend,
    isAsyncEncryptionAvailable:async ()=>true,isEncryptionAvailable:()=>true,
    encryptStringAsync:async text=>seal(fresh,text),
    encryptString:text=>{calls.push('encrypt');return seal('v11',text)},
    decryptStringAsync:async data=>{
      if (!data.toString().startsWith(known)) throw Error('unknown key')
      return {result:data.toString().slice(3),shouldReEncrypt:false}
    },
    decryptString:data=>{calls.push('decrypt');return data.toString().slice(3)}}
}

test('tokenul se criptează asincron, iar cel vechi rămâne citibil',async ()=>{
  const modern=storage()
  const box=systemVault(modern,'linux')
  assert.ok(await box.available())
  assert.deepEqual(await box.decrypt(await box.encrypt(token)),{text:token,stale:false})
  assert.deepEqual(modern.calls,[])
  const old=storage({known:'v12'})
  assert.deepEqual(await systemVault(old,'linux').decrypt(Buffer.from('v11'+token).toString('base64')),{text:token,stale:true})
  assert.deepEqual(old.calls,['decrypt'])
})

test('o cheie cunoscută de oricine nu este acceptată pentru token',async ()=>{
  assert.equal(await systemVault(storage({backend:'basic_text'}),'linux').available(),false)
  const box=systemVault(storage({fresh:'v10'}),'linux')
  assert.match(Buffer.from(await box.encrypt(token),'base64').toString(),/^v11/)
})

test('deconectarea în timpul criptării nu lasă tokenul pe disc',async t=>{
  let release
  const wait=new Promise(resolve=>release=resolve)
  const {file}=setup(t)
  const store=accounts(file,{...vault(),encrypt:async text=>{await wait;return text}})
  const saving=store.save({server,user:'DJ',userId:user,token},true)
  store.forget()
  release()
  assert.equal(await saving,false)
  assert.equal(JSON.parse(readFileSync(file,'utf8')).token,undefined)
})
