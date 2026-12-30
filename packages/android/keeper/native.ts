import { read } from '../host.ts'

// What Android offers to the page of the connections, and only to it.
type Native = {
  ready():void
  reply(id:number,answer:string):void
  changed():void
  http(id:number,request:string):void
  stop(id:number):void
  open(url:string):void
  clear(account:string):void
  hash(text:string):string
  load(name:string):string
  save(name:string,text:string):string
  move(from:string,to:string):string
  erase(name:string):string
  seal(text:string):string
  unseal(text:string):string
}
export const native = ()=>(globalThis as unknown as {noctactKeeper:Native}).noctactKeeper
// The answer of a question that may fail.
export const told = (answer:string)=>read(answer) as string
