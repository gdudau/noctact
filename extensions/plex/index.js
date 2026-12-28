const cloud = 'https://plex.tv/api/v2/'
// The texts of the manifest, set when the application starts the connection.
let tr = text=>text
const headers = ({device,version},token)=>({'X-Plex-Product':'NOCTACT','X-Plex-Version':version,
  'X-Plex-Client-Identifier':device,...(token && {'X-Plex-Token':token})})
const start = 'X-Plex-Container-Start', size = 'X-Plex-Container-Size'
const direct = uri=>/^https:\/\/[^/]+\.plex\.direct(:\d+)?$/.test(uri)

// Addresses of one server, the fastest kind first. All are tried at once and the first good one wins.
function* reach(input,server) {
  const rank = item=>item.relay ? 2 : item.local ? 0 : 1
  const places = (server.connections??[]).filter(item=>direct(item.uri)).sort((a,b)=>rank(a)-rank(b)).slice(0,16)
  if (!places.length) return
  const answers = yield places.map(({uri})=>({url:uri+'/identity',headers:headers(input),optional:true,timeout:6000}))
  const index = answers.findIndex(({ok,data})=>ok && data?.MediaContainer?.machineIdentifier===server.clientIdentifier)
  return places[index]?.uri
}
function* servers(input,token) {
  const answer = yield {url:cloud+'resources',query:{includeHttps:'1',includeRelay:'1',includeIPv6:'1'},
    headers:headers(input,token),optional:true}
  const list = Array.isArray(answer.data) ? answer.data : []
  return {...answer,list:list.filter(item=>String(item.provides).split(',').includes('server') && item.accessToken)}
}
function* permission(input) {
  const pin = yield {url:cloud+'pins',method:'POST',query:{strong:'true'},headers:headers(input)}
  if (!Number.isInteger(pin?.id) || !/^[\w-]+$/.test(pin.code)) return
  yield {open:'https://app.plex.tv/auth#?clientID='+encodeURIComponent(input.device)+'&code='+pin.code+
    '&context%5Bdevice%5D%5Bproduct%5D=NOCTACT',
    message:tr('Conectează-te în pagina Plex deschisă în browser, apoi revino aici.')}
  while (true) {
    yield {wait:2000}
    const {status,data} = yield {url:cloud+'pins/'+pin.id,headers:headers(input),optional:true}
    if (data?.authToken) return data.authToken
    if (status===404) return
  }
}

const sorts = {name:['titleSort'],artist:['artist.titleSort','album.titleSort','track.index'],
  album:['album.titleSort','track.index'],duration:['duration']}
const sorted = order=>(sorts[order?.field]??sorts.name)
  .map((name,index)=>name+(order?.desc && !index ? ':desc' : '')).join(',')
// Title, artist or album. The order of the pairs matters to Plex.
const search = text=>[['push','1'],['title',text],['or','1'],['artist.title',text],['or','1'],['album.title',text],['pop','1']]

function* container(input,path,query=[],optional=false) {
  const answer = yield {path,query,headers:headers(input,input.account.token),optional}
  return optional ? answer.ok ? answer.data?.MediaContainer : undefined : answer?.MediaContainer
}
function* window(input,section,offset,limit) {
  const {query,order} = input
  const path = '/library/sections/'+section.key+'/all'
  const range = [[start,String(offset)],[size,String(limit)]]
  const full = [['type','10'],...(query ? search(query) : []),['sort',sorted(order)],...range]
  // An older server may refuse the combined search or sorting, so the simple form is tried next.
  return (yield* container(input,path,full,true)) ??
    (yield* container(input,path,[['type','10'],...(query ? [['title',query]] : []),['sort','titleSort'],...range]))
}
// The server makes the picture smaller. The token stays in the headers.
function cover(input,item) {
  const thumb = [item.thumb,item.parentThumb,item.grandparentThumb].find(path=>/^\/library\/[\w/.-]+$/.test(path??''))
  if (thumb) return {path:'/photo/:/transcode?width=240&height=240&minSize=1&upscale=0&url='+encodeURIComponent(thumb),
    headers:headers(input,input.account.token)}
}
function track(input,item) {
  const media = item.Media?.[0], part = media?.Part?.[0]
  if (item.type!=='track' || !String(part?.key).startsWith('/library/parts/')) return []
  return [{
    id:String(item.ratingKey),name:item.title,artist:item.originalTitle||item.grandparentTitle,album:item.parentTitle,
    duration:item.duration/1000,size:Number(part.size),format:media.container||part.container,bitrate:media.bitrate*1000,
    year:Number(item.parentYear||item.year),cover:cover(input,item),audio:{path:part.key,headers:headers(input,input.account.token)}
  }]
}
const tracks = (input,items=[])=>items.flatMap(item=>track(input,item))
const total = data=>data?.totalSize??data?.size??0

const source = {
  *login(input) {
    let typed
    if (input.server) {
      const {data} = yield {path:'/identity',headers:headers(input),optional:true}
      typed = data?.MediaContainer?.machineIdentifier
      if (!typed) return {error:tr('La adresa scrisă nu răspunde un server Plex.')}
    }
    const token = yield* permission(input)
    if (!token) return {error:tr('Autentificarea Plex a expirat. Încearcă din nou.')}
    const profile = yield {url:cloud+'user',headers:headers(input,token)}
    const {list} = yield* servers(input,token)
    const own = typed ? list.filter(item=>item.clientIdentifier===typed) : list
    if (!own.length) return {error:typed ? tr('Contul Plex nu are acces la serverul de la adresa scrisă.') : tr('Contul Plex nu are niciun server.')}
    let index = 0
    if (own.length>1) index = yield {message:tr('Alege serverul. Pe celelalte le poți adăuga apoi separat.'),
      choose:own.map(item=>({title:item.name,detail:item.owned ? tr('Serverul tău') : tr('Partajat cu tine')}))}
    const server = own[index]
    const address = input.server || (yield* reach(input,server))
    if (!address) return {error:tr('Serverul {name} nu răspunde. Dacă rețeaua blochează adresele plex.direct, scrie adresa lui.',{name:server.name})}
    return {server:address,userId:String(profile.uuid||profile.id),user:profile.username||profile.title||'Plex',
      identity:server.clientIdentifier,label:server.name,token:server.accessToken,refresh:token}
  },
  *resume(input) {
    const {account} = input
    const check = yield {path:'/library/sections',headers:headers(input,account.token),optional:true,timeout:6000}
    if (check.ok) return account
    // The address or the token of the server may have changed. The Plex account knows the new ones.
    const {status,ok,list} = yield* servers(input,account.refresh)
    if (status===401) return {error:tr('Sesiunea Plex a expirat.'),expired:true}
    if (!ok) return {error:tr('Serverul Plex și plex.tv nu răspund.')}
    const server = list.find(item=>item.clientIdentifier===account.identity)
    if (!server) return {error:tr('Contul Plex nu mai are acces la acest server.')}
    const address = check.status ? account.server : yield* reach(input,server)
    if (!address) return {error:tr('Serverul {name} nu răspunde.',{name:server.name})}
    return {...account,server:address,token:server.accessToken}
  },
  *list(input) {
    const {offset,limit} = input
    const found = yield* container(input,'/library/sections')
    const music = (found?.Directory??[]).filter(item=>item.type==='artist')
    if (music.length===1) {
      const data = yield* window(input,music[0],offset,limit)
      return {items:tracks(input,data?.Metadata),total:total(data)}
    }
    // Several music libraries follow one another, each one sorted.
    let before = 0
    const items = []
    for (const section of music) {
      const from = Math.max(0,offset-before)
      const data = yield* window(input,section,from,limit-items.length)
      items.push(...tracks(input,data?.Metadata))
      before += total(data)
    }
    return {items,total:before}
  },
  *recall(input) {
    const ids = input.ids.filter(id=>/^\d+$/.test(id))
    if (!ids.length) return {items:[]}
    const all = yield* container(input,'/library/metadata/'+ids.join(','),[],true)
    if (all) return {items:tracks(input,all.Metadata)}
    // One deleted track may refuse the whole request.
    const items = []
    for (let i=0;i<ids.length;i+=8) {
      const answers = yield ids.slice(i,i+8).map(id=>
        ({path:'/library/metadata/'+id,headers:headers(input,input.account.token),optional:true}))
      for (const {data} of answers) items.push(...tracks(input,data?.MediaContainer?.Metadata))
    }
    return {items}
  },
  *playlists(input) {
    const lists = yield* container(input,'/playlists',{playlistType:'audio'})
    const matches = []
    for (const list of lists?.Metadata??[]) {
      for (let from=0;;) {
        const data = yield* container(input,'/playlists/'+list.ratingKey+'/items',{[start]:String(from),[size]:'200'},true)
        const items = data?.Metadata??[]
        const found = items.some(item=>String(item.ratingKey)===input.id)
        if (found) matches.push({id:String(list.ratingKey),name:list.title})
        from += items.length
        if (found || !items.length || from>=total(data)) break
      }
    }
    return matches
  },
  *logout(input) {
    const {ok} = yield {url:cloud+'users/signout',method:'DELETE',headers:headers(input,input.account.refresh),optional:true}
    return ok
  }
}
function activate(sdk) {
  tr = sdk.tr
  sdk.source(source)
}
