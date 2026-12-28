import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readdirSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {service} from './helpers/source.mjs'
import {stream} from '../packages/connections/stream.cjs'
import {createPictures} from '../packages/connections/pictures.cjs'
import {createArtwork,subject} from '../apps/desktop/artwork.cjs'
import {asTrack} from '../packages/connections/model.ts'
import {pictures} from '../packages/library/covers.ts'

const jpeg=()=>new Response('poza',{headers:{'content-type':'image/jpeg'}})
const hex=c=>c.repeat(32)

test('Jellyfin dă coperta piesei sau a albumului, fără token la interfață',async()=>{
  const {client}=await service('jellyfin')
  const calls=[]
  const row=(id,extra)=>({Id:hex(id),Name:id,Type:'Audio',MediaSources:[{Size:1}],...extra})
  const album={AlbumId:hex('f'),AlbumPrimaryImageTag:'t2'}
  const source=client(async(url,options)=>{
    calls.push({url,...options})
    if (url.endsWith('AuthenticateByName')) return Response.json({User:{Id:'u1'},AccessToken:'tok-secret'})
    if (url.includes('/Items?')) return Response.json({TotalRecordCount:4,Items:[
      row('a',{ImageTags:{Primary:'t1'},...album}),row('b',album),row('c',album),row('d',{})]})
    return jpeg()
  })
  await source.login('http://127.0.0.1:1','dj','x')
  const tracks=(await source.list()).tracks.map(item=>asTrack('jellyfin',item,false))
  assert.ok(!JSON.stringify(tracks).includes('tok-secret'))
  assert.deepEqual(tracks.map(({art})=>!!art),[true,true,true,false])
  const get=art=>stream(source,new Request(art))
  assert.equal(await (await get(tracks[0].art)).text(),'poza')
  assert.match(calls.at(-1).url,new RegExp('/Items/'+hex('a')+'/Images/Primary\\?maxWidth=240&quality=85&tag=t1$'))
  const before=calls.length
  await Promise.all([get(tracks[1].art),get(tracks[2].art)])
  assert.equal(calls.length,before+1)
  assert.equal((await get(tracks[3].url.replace('jellyfin/','jellyfin/cover/'))).status,404)
  await source.logout()
  assert.equal((await get(tracks[0].art)).status,404)
})

test('coperta este refuzată dacă nu este o imagine, iar o eroare de rețea nu se ține minte',async()=>{
  let answer=()=>new Response('<script>',{headers:{'content-type':'text/html'}})
  const ask=createPictures(async()=>answer())
  assert.equal(await ask({path:'/a'}),undefined)
  answer=()=>{throw Error('offline')}
  await assert.rejects(ask({path:'/b'}))
  answer=jpeg
  assert.equal((await ask({path:'/b'})).type,'image/jpeg')
})

const album=(artist,title)=>({title,artist:{name:artist},cover_medium:'https://cdn-images.dzcdn.net/'+title+'.jpg'})
function shelf(t,answer) {
  const folder=mkdtempSync(join(tmpdir(),'noctact-'))
  t.after(()=>rmSync(folder,{recursive:true,force:true}))
  const asked=[]
  const options={wait:async()=>{},fetch:async url=>{asked.push(String(url));return String(url).includes('dzcdn') ? jpeg() : answer(String(url))}}
  return {folder,asked,options,art:createArtwork(folder,options)}
}

test('coperta de pe internet se caută o dată pe album și rămâne pe disc',async t=>{
  const {folder,asked,options,art}=shelf(t,()=>Response.json({data:[album('Altcineva','Unu'),album('Ana','Unu')]}))
  const found=await Promise.all([art({artist:'Ana',album:'Unu',title:'x'}),art({artist:'ana',album:'UNU',title:'y'})])
  assert.deepEqual(found.map(({data})=>String(data)),['poza','poza'])
  assert.equal(asked.length,2)
  await createArtwork(folder,options)({artist:'Ana',album:'Unu',title:'z'})
  assert.equal(asked.length,2)
  assert.equal(readdirSync(folder).length,1)
})

test('alt artist nu dă coperta greșită, iar lipsa ei se ține minte 30 de zile',async t=>{
  const {folder,asked,options,art}=shelf(t,()=>Response.json({data:[album('Altcineva','Unu')]}))
  assert.equal(await art({artist:'Ana',album:'Unu',title:'Piesa'}),undefined)
  assert.equal(asked.length,2)
  assert.equal(await art({artist:'Ana',album:'Unu',title:'Piesa'}),undefined)
  assert.equal(asked.length,2)
  await createArtwork(folder,{...options,now:()=>Date.now()+31*86400000})({artist:'Ana',album:'Unu',title:'Piesa'})
  assert.equal(asked.length,4)
})

test('un serviciu ocupat este reîntrebat și nu lasă urme',async t=>{
  let busy=true
  const {folder,art}=shelf(t,()=>Response.json(busy ? {error:{code:4}} : {data:[album('Ana','Unu')]}))
  await assert.rejects(art({artist:'Ana',album:'Unu'}),/busy/)
  assert.deepEqual(readdirSync(folder),[])
  busy=false
  assert.ok(await art({artist:'Ana',album:'Unu'}))
})

test('fișierele fără etichete se caută după nume, iar internetul este folosit doar cu acord',()=>{
  assert.deepEqual(subject({artist:'',title:'Ana - Marea (Remix)'}),{artist:'Ana',album:'',title:'Marea'})
  assert.equal(subject({artist:'',title:'pista 1'}),undefined)
  const track={id:'7',name:'Marea',artist:'Ana',cover:1,modified:5}
  assert.deepEqual(pictures(track,false),['deckmedia://local/art/7?v=5'])
  assert.deepEqual(pictures({...track,cover:0},false),[])
  assert.match(pictures({...track,cover:0},true)[0],/^deckmedia:\/\/web\/cover\?artist=Ana&album=&title=Marea$/)
})
