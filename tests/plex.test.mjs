import {test} from 'node:test'
import assert from 'node:assert/strict'
import {service} from './helpers/source.mjs'

const {client}=await service('plex')
const home='https://10-0-0-2.abc.plex.direct:32400', away='https://1-2-3-4.abc.plex.direct:32400'
const server=(name,id,uri=home)=>({name,provides:'server',clientIdentifier:id,owned:true,accessToken:'server-token-'+id,
  connections:[{uri:away,local:false,relay:false},{uri,local:true,relay:false}]})
const song=(key,title='Piesa '+key)=>({type:'track',ratingKey:String(key),title,grandparentTitle:'Artist',parentTitle:'Album',duration:180000,
  Media:[{bitrate:320,container:'mp3',Part:[{key:'/library/parts/'+key+'/1/file.mp3',size:7000}]}]})

// A small plex.tv with one server behind it.
function world(patch={}) {
  const state={calls:[],polls:0,down:[],servers:[server('Acasă','m1')],sections:[{key:'1',type:'movie'},{key:'2',type:'artist'}],
    songs:{2:[song(1),song(2),song(3)]},...patch}
  const box=data=>Response.json({MediaContainer:data})
  state.fetch=async(url,{method,headers})=>{
    state.calls.push({url,method,headers})
    const {host,pathname,searchParams:q}=new URL(url)
    if (state.down.some(name=>url.startsWith(name))) throw Error('offline')
    if (host==='plex.tv') {
      if (pathname.endsWith('/pins')) return Response.json({id:7,code:'cod-lung',authToken:null})
      if (pathname.endsWith('/pins/7')) return Response.json({id:7,authToken:++state.polls>1?'account-token-1':null})
      if (headers['X-Plex-Token']!=='account-token-1' || state.revoked) return new Response(null,{status:401})
      if (pathname.endsWith('/user')) return Response.json({id:5,uuid:'u5',username:'DJ',authToken:'account-token-1'})
      if (pathname.endsWith('/resources')) return Response.json([...state.servers,{name:'TV',provides:'player'}])
      if (pathname.endsWith('/signout')) return new Response(null,{status:204})
    }
    if (pathname==='/identity') return box({machineIdentifier:'m1'})
    if (headers['X-Plex-Token']!=='server-token-m1') return new Response(null,{status:401})
    if (pathname==='/library/sections') return box({Directory:state.sections})
    const [,key]=pathname.match(/^\/library\/sections\/(\d+)\/all$/)??[]
    if (key) {
      if (state.old && (q.has('push') || q.get('sort')!=='titleSort')) return new Response(null,{status:400})
      const from=Number(q.get('X-Plex-Container-Start')),count=Number(q.get('X-Plex-Container-Size'))
      return box({totalSize:state.songs[key].length,Metadata:state.songs[key].slice(from,from+count)})
    }
    if (pathname.startsWith('/library/metadata/')) {
      const ids=pathname.split('/').at(-1).split(',')
      return ids.includes('9') ? new Response(null,{status:404}) : box({Metadata:ids.map(id=>song(id))})
    }
    if (pathname==='/playlists') return box({Metadata:[{ratingKey:'50',title:'Club'},{ratingKey:'51',title:'Gol'}]})
    if (pathname==='/playlists/50/items') return box({totalSize:1,Metadata:[song(1)]})
    if (pathname.endsWith('/items')) return box({totalSize:0})
    if (pathname.startsWith('/library/parts/')) return new Response('sunet',{status:206})
    return new Response(null,{status:404})
  }
  return state
}

test('conectarea Plex trece prin browser și alege adresa locală',async()=>{
  const plex=world(),opened=[]
  const source=client(plex.fetch,'dispozitiv',{open:url=>opened.push(url)})
  await source.login()
  assert.match(opened[0],/^https:\/\/app\.plex\.tv\/auth#\?clientID=dispozitiv&code=cod-lung&/)
  const account=source.credentials()
  assert.deepEqual([account.server,account.user,account.label,account.identity,account.auto],[home,'DJ','Acasă','m1',true])
  assert.deepEqual([account.token,account.refresh],['server-token-m1','account-token-1'])
  const {tracks,total}=await source.list('a b',0,{field:'artist',desc:true})
  const last=plex.calls.at(-1).url
  assert.ok(last.includes('push=1&title=a%20b&or=1&artist.title=a%20b&or=1&album.title=a%20b&pop=1'),last)
  assert.equal(new URL(last).searchParams.get('sort').split(',')[0],'artist.titleSort:desc')
  assert.equal(total,3)
  const {id:_,noteKey,...track}=tracks[0]
  assert.deepEqual(track,{name:'Piesa 1',artist:'Artist',album:'Album',duration:180,size:7000,format:'mp3',bitrate:320000,genres:'',year:null})
  const audio=await source.audio(tracks[0].id,'GET','bytes=0-')
  assert.equal(audio.status,206)
  assert.equal(plex.calls.at(-1).headers['X-Plex-Token'],'server-token-m1')
  assert.ok(plex.calls.every(({url})=>!url.includes('token')))
  assert.deepEqual((await source.playlists(tracks[0].id)).map(({name})=>name),['Club'])
  assert.equal((await source.recall([noteKey]))[0].name,'Piesa 1')
  assert.equal(await source.logout(),true)
  assert.equal(plex.calls.at(-1).method,'DELETE')
})

test('mai multe servere cer o alegere, iar adresa scrisă îl alege direct',async()=>{
  const plex=world({servers:[server('Studio','m0'),server('Acasă','m1')]})
  let source, asked=0
  const changed=()=>{
    if (source.step()?.options) {asked++;source.answer(1)}
  }
  source=client(plex.fetch,'d',{changed})
  await source.login()
  assert.deepEqual([asked,source.credentials().label],[1,'Acasă'])
  source=client(plex.fetch,'d',{changed})
  await source.login('http://192.168.1.5:32400')
  assert.deepEqual([asked,source.credentials().server,source.credentials().auto],[1,'http://192.168.1.5:32400',undefined])
})

test('serverul Plex se regăsește la altă adresă, cu aceleași chei pentru note',async()=>{
  const plex=world()
  const first=client(plex.fetch)
  await first.login()
  const saved=first.credentials()
  const key=(await first.list()).tracks[0].noteKey
  plex.down=[home]
  const next=client(plex.fetch)
  await next.resume(saved)
  assert.equal(next.credentials().server,away)
  assert.equal((await next.list()).tracks[0].noteKey,key)
  plex.down=[home,away,'https://plex.tv']
  await assert.rejects(client(plex.fetch).resume(saved),error=>/nu răspund/.test(error.message) && !error.code)
  plex.down=[home]
  plex.revoked=true
  await assert.rejects(client(plex.fetch).resume(saved),error=>error.code==='AUTH')
})

test('bibliotecile Plex se parcurg pe rând, inclusiv pe un server mai vechi',async()=>{
  const many=(from,count)=>Array.from({length:count},(_,i)=>song(from+i))
  const plex=world({old:true,sections:[{key:'2',type:'artist'},{key:'3',type:'artist'}],songs:{2:many(100,130),3:many(300,90)}})
  const source=client(plex.fetch)
  await source.login()
  const page=await source.list('x',100,{field:'album'})
  assert.equal(page.total,220)
  assert.equal(page.tracks.length,100)
  assert.deepEqual([page.tracks[0].name,page.tracks[29].name,page.tracks[30].name],['Piesa 200','Piesa 229','Piesa 300'])
  const rest=await source.list('x',200)
  assert.deepEqual([rest.tracks.length,rest.tracks[0].name],[20,'Piesa 370'])
  const keys=page.tracks.slice(0,2).map(({noteKey})=>noteKey)
  const gone=keys[0].replace(/\d+$/,'9')
  assert.equal((await source.recall([...keys,gone])).length,2)
})
