// token is a mark. NOCTACT puts the real one in its place, only on requests to this server.
const headers = ({device,version,platform='Desktop'},token)=>({Authorization:'MediaBrowser Client="NOCTACT", Device="'+platform+'", DeviceId="'+
  device+'", Version="'+version+'"'+(token ? ', Token="'+token+'"' : '')})
const valid = id=>/^[a-f0-9-]{32,36}$/i.test(id)
const page = 100

// The picture of the track or of its album. The tag changes together with the picture.
function cover(input,item) {
  const own = item.ImageTags?.Primary
  const [id,tag] = own ? [item.Id,own] : [item.AlbumId,item.AlbumPrimaryImageTag]
  if (valid(id) && /^[\w-]{1,80}$/.test(tag??''))
    return {path:'/Items/'+id+'/Images/Primary?maxWidth=240&quality=85&tag='+tag,headers:headers(input,input.account.token)}
}
function track(input,item) {
  const media = item.MediaSources?.[0]
  return {
    id:item.Id,name:item.Name,artist:item.Artists?.join(' · '),album:item.Album,
    duration:Number(item.RunTimeTicks)/1e7,size:media?.Size,format:media?.Container,bitrate:Number(media?.Bitrate),
    year:Number(item.ProductionYear),genres:item.Genres?.slice(0,10).join(', '),cover:cover(input,item),
    audio:{path:'/Audio/'+item.Id+'/stream?Static=true',headers:headers(input,input.account.token)}
  }
}
function* items(input,query) {
  const {account} = input
  const data = yield {path:'/Items',headers:headers(input,account.token),query:{UserId:account.userId,
    EnableImageTypes:'Primary',ImageTypeLimit:'1',EnableUserData:'false',Fields:'MediaSources,Genres',...query}}
  if (!Array.isArray(data?.Items)) return {items:null}
  return {total:data.TotalRecordCount,
    items:data.Items.filter(item=>valid(item?.Id) && item.Type==='Audio').map(item=>track(input,item))}
}
// Asks for page after page until visit returns true.
function* pages(input,path,query,visit) {
  const {account} = input
  for (let start=0;;) {
    const data = yield {path,headers:headers(input,account.token),query:{UserId:account.userId,
      StartIndex:String(start),Limit:String(page),EnableImages:'false',EnableUserData:'false',...query}}
    const found = data?.Items??[]
    if ((yield* visit(found)) || !found.length) return
    start += found.length
    if (data.TotalRecordCount==null ? found.length<page : start>=data.TotalRecordCount) return
  }
}

const source = {
  *login(input) {
    const {User,AccessToken} = yield {path:'/Users/AuthenticateByName',method:'POST',headers:headers(input),
      json:{Username:input.user,Pw:input.password}}
    return {userId:User?.Id,user:input.user,token:AccessToken}
  },
  *resume(input) {
    const {account} = input
    const profile = yield {path:'/Users/'+account.userId,headers:headers(input,account.token)}
    return {...account,userId:profile?.Id}
  },
  *list(input) {
    const {query,offset,limit,order} = input
    const fields = {artist:'Artist',album:'Album',duration:'Runtime',name:'SortName'}
    return yield* items(input,{Recursive:'true',IncludeItemTypes:'Audio',SortBy:fields[order?.field]??'SortName',
      SortOrder:order?.desc ? 'Descending' : 'Ascending',StartIndex:String(offset),Limit:String(limit),
      ...(query && {SearchTerm:query})})
  },
  *recall(input) {
    return yield* items(input,{Ids:input.ids.filter(valid).join(',')})
  },
  *playlists(input) {
    const matches = []
    yield* pages(input,'/Items',{Recursive:'true',IncludeItemTypes:'Playlist'},function*(lists) {
      for (const list of lists.filter(item=>valid(item.Id))) {
        yield* pages(input,'/Playlists/'+list.Id+'/Items',{},function*(found) {
          if (!found.some(item=>item.Id===input.id)) return false
          matches.push({id:list.Id,name:list.Name})
          return true
        })
      }
    })
    return matches
  },
  *logout(input) {
    const {ok} = yield {path:'/Sessions/Logout',method:'POST',headers:headers(input,input.account.token),optional:true}
    return ok
  }
}
function activate(deckforge) {deckforge.source(source)}
