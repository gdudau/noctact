import { hub } from '../../connections/hub.cjs'
import { accounts } from '../../../apps/desktop/accounts.cjs'
import { declareSource } from '../../extension-host/sourceManifest.cjs'
import { choose } from '../../language/dictionaries.mjs'
import { current } from '../../language/translate.mjs'
import { native, told } from './native.ts'
import { send } from './http.ts'

type Manifest = {id:string,name:string,translations?:Record<string,Record<string,string>>}
const index = 'connections.json'
// Android Keystore holds the key, so there is always a safe place for a token.
const vault = {
  available:async()=>true,
  encrypt:async(text:string)=>told(native().seal(text)),
  decrypt:async(text:string)=>({text:told(native().unseal(text)),stale:false})
}

// The accounts of the desktop application, over the files, the network and the keys of Android.
export function createKeeper(manifests:Manifest[]) {
  const sources = hub({
    folder:'remote',
    fetch:send as unknown as typeof fetch,
    store:(id:string)=>accounts('connection.'+id+'.json',vault),
    read() {
      try {return JSON.parse(told(native().load(index)))} catch {return {}}
    },
    write(data:object) {
      told(native().save(index+'.tmp',JSON.stringify(data)))
      told(native().move(index+'.tmp',index))
    },
    open:(url:string)=>native().open(url),
    changed:()=>native().changed()
  } as Parameters<typeof hub>[0])
  sources.sync(manifests.map(manifest=>{
    const about = declareSource(manifest)
    return {...about,name:manifest.name,code:about.provider,texts:()=>manifest.translations?.[current()]??{}}
  }))
  const channels:Record<string,(...args:any[])=>unknown> = {
    list:sources.list,add:sources.add,remove:sources.remove,call:sources.call,
    language:choose,
    // Only the native side asks these two.
    locate:sources.locate,stop:sources.stop
  }
  return async(id:number,channel:string,args:unknown[])=>{
    let answer:object
    try {
      if (!Object.hasOwn(channels,channel)) throw Error(channel)
      answer = {value:await channels[channel](...args)}
    } catch (error) {answer = {error:error instanceof Error ? error.message : String(error)}}
    native().reply(id,JSON.stringify(answer))
  }
}
