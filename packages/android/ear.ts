import { createEar, type Facts } from '../library/ear.mjs'
import { heardAddress } from '../sources/device.ts'

export { createEar }

// One worker for all tracks. It starts with the first one.
export function createHearing(open=()=>new Worker(new URL('./ear.worker.ts',import.meta.url),{type:'module'})) {
  const asked = new Map<string,{done:(facts:Facts)=>void,fail:(error:Error)=>void}>()
  let worker:Worker|undefined
  function begin() {
    const next = open()
    next.onmessage = ({data:{id,facts}}:MessageEvent<{id:string,facts?:Facts}>)=>{
      const answer = asked.get(id)
      asked.delete(id)
      if (facts) answer?.done(facts)
      else answer?.fail(Error(id))
    }
    // A broken worker is replaced for the next track.
    next.onerror = ()=>{
      worker = undefined
      next.terminate()
      asked.forEach(({fail})=>fail(Error('worker')))
      asked.clear()
    }
    return next
  }
  return (id:string)=>new Promise<Facts>((done,fail)=>{
    asked.set(id,{done,fail})
    worker ??= begin()
    worker.postMessage({id,address:heardAddress(id)})
  })
}
