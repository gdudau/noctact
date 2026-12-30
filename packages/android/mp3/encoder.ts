import { fault } from '../../recording/fault.cjs'
import type { Quality } from './lame'

export type Encoder = {encode(samples:Float32Array):Promise<Uint8Array>,end():Promise<Uint8Array>,close():void}

// One worker for each recording.
export async function openEncoder(start:Quality):Promise<Encoder> {
  const worker = new Worker(new URL('./mp3.worker.ts',import.meta.url),{type:'module'})
  const ask = (question:{start?:Quality,samples?:Float32Array})=>new Promise<Uint8Array>((done,fail)=>{
    worker.onmessage = ({data:{data}}:MessageEvent<{data?:Uint8Array}>)=>data ? done(data) : fail(fault('MP3'))
    worker.onerror = ()=>fail(fault('MP3'))
    worker.postMessage(question)
  })
  try {await ask({start})}
  catch (error) {
    worker.terminate()
    throw error
  }
  return {encode:samples=>ask({samples}),end:()=>ask({}),close:()=>worker.terminate()}
}
