import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Readable} from 'node:stream'
import {spawnSync} from 'node:child_process'
import {address} from '../packages/connections/network.cjs'
import {service} from './helpers/source.mjs'
import {stream} from '../packages/connections/stream.cjs'
import {analyze} from '../apps/desktop/analyze.cjs'
import {asTrack} from '../packages/connections/model.ts'

const {client}=await service('jellyfin')
const server='https://media.example.test/jellyfin/'
const token='only-in-the-main-process'
const user='a'.repeat(32)
const id='b'.repeat(32)
const row={Id:id,Name:'Piesă',Artists:['A','B'],Album:'Album',Type:'Audio',
  RunTimeTicks:30000000,MediaSources:[{Size:1000,Path:'/secret'}]}

async function setup(audio=()=>new Response('audio')) {
  const calls=[]
  const source=client(async (url,options)=>{
    calls.push({url,...options})
    if (url.endsWith('AuthenticateByName')) return Response.json({User:{Id:user},AccessToken:token})
    if (url.endsWith('/Sessions/Logout')) return new Response(null,{status:204})
    if (url.includes('/Items?')) return Response.json({Items:[row,{...row,Type:'Video'}],TotalRecordCount:101})
    return audio(options)
  })
  const account=await source.login(server,' DJ ','test')
  return {source,account,calls}
}

test('Jellyfin permite HTTPS și HTTP local, respinge adresele cu secrete',()=>{
  assert.equal(address(server),server.slice(0,-1))
  assert.equal(address('http://192.168.1.30:8096/'),'http://192.168.1.30:8096')
  for (const url of ['http://example.test','file:///music',server+'?api_key=bad','https://dj:pw@host/'])
    assert.throws(()=>address(url))
})

test('login, căutare paginată și date limitate la interfața DJ',async()=>{
  const {source,account,calls}=await setup()
  const page=await source.list('A & B',100)
  assert.deepEqual(account,{server:server.slice(0,-1),user:'DJ'})
  assert.deepEqual(JSON.parse(calls[0].body),{Username:'DJ',Pw:'test'})
  assert.equal(calls[0].url,server+'Users/AuthenticateByName')
  assert.equal(calls[0].redirect,'error')
  assert.ok(calls[1].headers.Authorization.includes(token))
  const params=new URL(calls[1].url).searchParams
  assert.equal(params.get('SearchTerm'),'A & B')
  assert.equal(params.get('UserId'),user)
  assert.equal(params.get('StartIndex'),'100')
  assert.equal(params.get('IncludeItemTypes'),'Audio')
  assert.equal(page.total,101)
  assert.equal(page.tracks.length,1)
  const track=asTrack('jellyfin',page.tracks[0],true)
  assert.equal(track.duration,3)
  assert.equal(track.artist,'A · B')
  assert.equal(track.file.size,1000)
  assert.equal(track.url,'deckmedia://jellyfin/'+track.id.slice(9))
  assert.ok(!JSON.stringify({track,account,page}).includes(token))
  assert.ok(!JSON.stringify(page).includes('/secret'))
  await assert.rejects(track.file.arrayBuffer())
})

test('fluxul transmite intervalele, exclude antete private și expiră la deconectare',async()=>{
  const {source,calls}=await setup(()=>new Response('abc',{status:206,headers:{
    'content-range':'bytes 2-4/10','content-type':'audio/flac','set-cookie':'secret'
  }}))
  const track=asTrack('jellyfin',(await source.list()).tracks[0],false)
  const read=()=>stream(source,new Request(track.url,{headers:{Range:'bytes=2-4'}}))
  const response=await read()
  assert.equal(response.status,206)
  assert.equal(await response.text(),'abc')
  assert.equal(response.headers.get('set-cookie'),null)
  assert.equal(response.headers.get('content-range'),'bytes 2-4/10')
  const call=calls.at(-1)
  assert.equal(call.url,server+'Audio/'+id+'/stream?Static=true')
  assert.equal(call.headers.Range,'bytes=2-4')
  assert.equal((await stream(source,new Request(track.url+'0'))).status,404)
  assert.equal((await stream(source,new Request(track.url,{method:'POST'}))).status,404)
  assert.equal((await stream(source,new Request(track.url,{headers:{Range:'bytes=1-2,4-6'}}))).status,416)
  assert.equal(await source.logout(),true)
  assert.ok(call.signal.aborted)
  assert.equal((await read()).status,404)
  await source.login(server,'DJ','test')
  await source.list()
  assert.equal((await read()).status,404)
})

test('erorile de conectare nu expun răspunsul sau parola',async()=>{
  const source=client(async()=>new Response('secret',{status:401}))
  await assert.rejects(source.login(server,'dj','secret'),e=>/refuzat/.test(e.message)&&!e.message.includes('secret'))
  await assert.rejects(source.list(),/Reconectează/)
})

test('analiza unui flux FLAC sintetic folosește conducta FFmpeg',async t=>{
  const data=spawnSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=frequency=600:duration=3','-f','flac','pipe:1'])
  if (data.error?.code==='ENOENT') return t.skip()
  const {source}=await setup(()=>new Response(data.stdout))
  const {tracks}=await source.list()
  const signal=new AbortController().signal
  const result=await source.audio(tracks[0].id,'GET',null,signal)
  const {peaks}=await analyze(Readable.fromWeb(result.body),3,signal)
  assert.equal(peaks.length,360)
  assert.ok(peaks[160]>10)
})

test('sortarea se aplică înaintea paginării și notele supraviețuiesc reconectării',async()=>{
  const {source,calls}=await setup()
  const page=await source.list('',100,{field:'duration',desc:true})
  const params=new URL(calls.at(-1).url).searchParams
  assert.equal(params.get('SortBy'),'Runtime')
  assert.equal(params.get('SortOrder'),'Descending')
  assert.equal(params.get('StartIndex'),'100')
  const [first]=page.tracks
  await source.logout()
  await source.login(server,'DJ','test')
  const [next]=(await source.list()).tracks
  assert.notEqual(first.id,next.id)
  assert.equal(first.noteKey,next.noteKey)
  assert.ok(first.noteKey.endsWith(id))
  await source.logout()
  await source.login('https://another.example.test','DJ','test')
  assert.notEqual((await source.list()).tracks[0].noteKey,next.noteKey)
})

test('playlisturi Jellyfin cu potrivire după ID pe pagina următoare',async()=>{
  const playlist='c'.repeat(32)
  const source=client(async url=>{
    if (url.endsWith('AuthenticateByName')) return Response.json({User:{Id:user},AccessToken:token})
    const params=new URL(url).searchParams
    if (params.get('IncludeItemTypes')==='Audio') return Response.json({Items:[row]})
    if (params.get('IncludeItemTypes')==='Playlist') return Response.json({
      TotalRecordCount:1,Items:[{Id:playlist,Name:'Club'}]
    })
    assert.ok(url.includes('/Playlists/'+playlist+'/Items'))
    return Response.json({TotalRecordCount:2,Items:[{Id:params.get('StartIndex')==='0'?user:id}]})
  })
  await source.login(server,'DJ','test')
  const [item]=(await source.list()).tracks
  const lists=await source.playlists(item.id)
  assert.equal(lists[0].name,'Club')
  assert.ok(lists[0].key.endsWith(playlist))
  await assert.rejects(source.playlists('absent'))
})
