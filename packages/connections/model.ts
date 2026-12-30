import type { Order } from '../library/order'
import type { Track } from '../sources/local'
import { remoteAddress } from '../sources/device.ts'
import { tr } from '../language/translate.mjs'

export type LoginForm = {server:'required'|'optional'|'none',user:boolean,password:boolean}
// id is one account, provider is the service. title is the name of the service.
export type Descriptor = {id:string,provider:string,title:string,orders:string[],login:LoginForm,related:boolean,playlists:boolean}
export type Step = {message:string,page:boolean,options?:{value:number,title:string,detail:string}[]}
// auto means that the address was found by the connection, not typed.
export type Account = {server?:string,user?:string,label?:string,scope?:string,auto?:boolean,connected:boolean,saved:boolean,error:string,step?:Step}
export type Item = {id:string,noteKey:string,name:string,artist:string,album:string,duration:number|null,size:number,art?:boolean}
export type Page = {tracks:Item[],total:number}
export type Bridge = {
  list():Promise<(Descriptor&Account)[]>
  add(provider:string):Promise<string>
  remove(id:string):Promise<boolean|undefined>
  onChange(listener:()=>void):()=>void
  call(id:string,method:string,...args:unknown[]):Promise<any>
}

// The requests about music that one source answers.
export function catalog(api:Bridge,id:string) {
  return {
    list:(query:string,offset:number,order:Order):Promise<Page>=>api.call(id,'list',query,offset,order),
    related:(query:string):Promise<Page>=>api.call(id,'related',query),
    recall:(keys:string[]):Promise<Item[]>=>api.call(id,'recall',keys),
    playlists:(track:string):Promise<{name:string,key:string}[]>=>api.call(id,'playlists',track.slice(id.length+1)),
    cancelScan:():Promise<void>=>api.call(id,'cancelScan')
  }
}

export function asTrack(source:string,{id,size,art,...fields}:Item,analyze:boolean):Track {
  return {...fields,id:source+':'+id,url:remoteAddress(source,id),source,analyze,
    ...(art && {art:remoteAddress(source,'cover/'+id)}),
    file:{size,async arrayBuffer(){throw Error(tr('Disponibil doar pentru fișiere locale.'))}}}
}

// With several accounts of one service, the name also tells which server it is.
export function named<T extends Descriptor&Account>(items:T[]):(T&{name:string})[] {
  const place = ({label,server}:Account)=>{
    if (label || !server) return label||tr('server nou')
    try {return new URL(server).host} catch {return server}
  }
  const plain = items.map(item=>items.filter(other=>other.provider===item.provider).length>1 ?
    item.title+' · '+place(item) : item.title)
  return items.map((item,i)=>({...item,
    name:plain[i]+(item.user && plain.filter(name=>name===plain[i]).length>1 ? ' ('+item.user+')' : '')}))
}

export function message(error:unknown) {
  return error instanceof Error ? error.message.replace(/^.*?Error: /,'') : tr('Sursă indisponibilă.')
}
