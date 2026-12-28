import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { registry } from '../packages/connections/registry.cjs'

// Forty frames of 128 kbps, silent but complete.
const frame = new Uint8Array(417)
frame.set([255,251,144,0])
const song = Buffer.concat(Array.from({length:40},()=>frame))
const wait = ms=>new Promise(done=>setTimeout(done,ms))

function stage(t,answer) {
  const folder = mkdtempSync(join(tmpdir(),'deckforge-copies-')), calls = []
  t.after(()=>rmSync(folder,{recursive:true,force:true}))
  const none = async()=>{}
  const source = {login:none,resume:none,credentials:()=>undefined,detach:()=>{},logout:none,list:none,recall:none,
    audio:async(id,method,range,signal)=>{
      calls.push([id,range])
      return answer(id,range,signal)
    }}
  const sources = registry([{id:'unu',name:'Unu',source,store:{load:()=>({}),drop:()=>{},forget:()=>{}}}],folder)
  const ask = (range,signal,id='s/1')=>sources.respond(new Request('deckmedia://unu/'+id,{signal,headers:range ? {range} : {}}))
  return {sources,ask,calls,files:()=>readdirSync(join(folder,'unu')),folder}
}
const reply = (data,type='audio/mpeg')=>new Response(data,{headers:{'content-type':type,'content-length':String(data.length)}})

test('un MP3 de pe server este descărcat o dată și redat cu lista cadrelor',async t=>{
  const {sources,ask,calls,files} = stage(t,()=>reply(song))
  // The analysis hears the file as the server has it, without another download.
  const [whole,part,heard] = await Promise.all([ask('bytes=0-'),ask('bytes=100-199'),sources.audio('unu:s/1')])
  assert.deepEqual([whole.status,whole.headers.get('content-type')],[206,'audio/mp4'])
  const data = Buffer.from(await whole.arrayBuffer())
  assert.equal(data.toString('latin1',4,8),'ftyp')
  assert.ok(data.subarray(-song.length).equals(song))
  assert.equal(part.headers.get('content-range'),'bytes 100-199/'+data.length)
  assert.ok(Buffer.from(await part.arrayBuffer()).equals(data.subarray(100,200)))
  assert.ok(Buffer.from(await heard.arrayBuffer()).equals(song))
  assert.equal(calls.length,1)
  assert.equal(files().length,1)
  await sources.call('unu','logout')
  await wait(30)
  assert.equal(files().length,0)
})

test('celelalte formate și fișierele foarte mari vin direct de la server',async t=>{
  const {ask,calls,files} = stage(t,(id,range)=>range ? new Response('abc',{status:206,headers:{'content-type':'audio/flac'}}) :
    id==='mare' ? new Response('x',{headers:{'content-type':'audio/mpeg','content-length':String(1e9)}}) : reply(song,'audio/flac'))
  for (const id of ['s/1','mare']) {
    assert.equal(await (await ask('bytes=0-',undefined,id)).text(),'abc')
    assert.equal(await (await ask('bytes=5-7',undefined,id)).text(),'abc')
  }
  // The type is asked for only once.
  assert.deepEqual(calls.map(([,range])=>range),[null,'bytes=0-','bytes=5-7',null,'bytes=0-','bytes=5-7'])
  assert.equal(files().length,0)
})

test('piesa scoasă de pe deck nu se mai descarcă, iar o eroare nu se păstrează',async t=>{
  let ended = false, broken = true
  const {ask,files} = stage(t,(id,_range,signal)=>{
    if (id==='lent') {
      signal.addEventListener('abort',()=>{ended = true})
      return new Response(new ReadableStream({start:it=>it.enqueue(song)}),{headers:{'content-type':'audio/mpeg','content-length':'99999'}})
    }
    return broken ? new Response(null,{status:503}) : reply(song)
  })
  const job = new AbortController(), pending = ask('bytes=0-',job.signal,'lent')
  await wait(50)
  job.abort()
  assert.equal((await pending).status,502)
  await wait(50)
  assert.ok(ended)
  assert.equal(files().length,0)
  assert.equal((await ask('bytes=0-')).status,503)
  broken = false
  assert.equal((await ask('bytes=0-')).headers.get('content-type'),'audio/mp4')
})

test('se păstrează doar ultimele copii',async t=>{
  const {ask,files,folder} = stage(t,()=>reply(song))
  for (let i=0;i<15;i++) await (await ask('bytes=0-',undefined,'s/'+i)).arrayBuffer()
  await wait(50)
  assert.equal(files().length,12)
  assert.ok(existsSync(folder))
})
