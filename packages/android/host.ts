// What the Java side offers to the page. Texts, numbers and booleans are the only things that cross.
export type Host = {
  sql(text:string,values:string,rows:boolean):string
  music(id:number):void
  tags(id:number,path:string):void
  // A piece of a file, in base64.
  part(id:number,path:string,at:number,length:number):void
  lost(id:number,paths:string):void
  playing(on:boolean):void
  connect(id:number,channel:string,args:string):void
  room():number
  record(name:string):string
  write(data:string,position:number):string
  seal(size:number):string
  // Without keeping, the new file is deleted.
  end(keep:boolean):string
}
type Answer = {value?:unknown,error?:string}
export const host = ()=>(globalThis as unknown as {noctactHost:Host}).noctactHost

// The errors of SQLite carry their number inside the message, and those of the disk their name.
function opened({value,error}:Answer) {
  if (error===undefined) return value
  const code = /\b(ENOSPC|EIO|ENOENT)\b/.exec(error)?.[1], number = /code (\d+)/.exec(error)?.[1]
  throw Object.assign(Error(error),code && {code},number && {errcode:+number})
}
export const read = (answer:string)=>opened(JSON.parse(answer))

// Slow questions get their answer later, through one global function.
const waiting = new Map<number,(answer:Answer)=>void>()
let last = 0
// changed is called when something happened to an account.
export function listen(changed:()=>void) {
  Object.assign(globalThis,{noctactChanged:changed,noctactAnswer(id:number,answer:Answer) {
    waiting.get(id)?.(answer)
    waiting.delete(id)
  }})
}
export function ask(question:(id:number)=>void) {
  return new Promise<unknown>((done,fail)=>{
    const id = ++last
    waiting.set(id,answer=>{
      try {done(opened(answer))} catch (error) {fail(error)}
    })
    question(id)
  })
}
