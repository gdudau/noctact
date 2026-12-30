import type { Place, Trial } from '../ui/probe'
import { read } from './host.ts'

type Outputs = {
  list():string
  start(id:number,notes:number):string
  stop(id:number):void
  device():string
  copy(text:string):void
}
const native = ()=>(globalThis as unknown as {noctactOutputs:Outputs}).noctactOutputs

export const createTrial = ():Trial=>({
  list:()=>read(native().list()) as Place[],
  start:(id,notes)=>read(native().start(id,notes)) as boolean,
  stop:id=>native().stop(id),
  about:()=>read(native().device()) as Record<string,string>,
  copy:text=>native().copy(text)
})
