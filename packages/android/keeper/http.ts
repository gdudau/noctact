import { read } from '../host.ts'
import { native } from './native.ts'

type Options = {method?:string,headers?:Record<string,string>,body?:string,signal?:AbortSignal}
const waiting = new Map<number,(answer:{value?:unknown,error?:string})=>void>()
let last = 0

export function listen() {
  Object.assign(globalThis,{noctactHttp(id:number,answer:object) {waiting.get(id)?.(answer)}})
}
// Takes the place of fetch. The request is made by Android, because a page may not ask another server for data.
export function send(url:string,{method='GET',headers={},body,signal}:Options={}) {
  return new Promise((done,fail)=>{
    const id = ++last
    const leave = ()=>{
      waiting.delete(id)
      native().stop(id)
      fail(signal!.reason)
    }
    if (signal?.aborted) return fail(signal.reason)
    signal?.addEventListener('abort',leave,{once:true})
    waiting.set(id,answer=>{
      waiting.delete(id)
      signal?.removeEventListener('abort',leave)
      try {
        const {status,text} = read(JSON.stringify(answer)) as {status:number,text:string}
        const data = new TextEncoder().encode(text)
        // The body has already arrived whole.
        done({status,ok:status>=200 && status<300,headers:new Headers(),
          body:Object.assign(data.length ? [data] : [],{cancel:async()=>{}})})
      } catch (error) {fail(error)}
    })
    native().http(id,JSON.stringify({url,method,headers,body}))
  })
}
