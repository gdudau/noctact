import address from 'wasm-media-encoders/wasm/mp3?url'
import { createLame, type Lame, type Quality } from './lame'

let lame:Lame|undefined
// Away from the page, so the console does not wait for the encoder. The page asks one thing at a time.
addEventListener('message',async({data:{start,samples}}:MessageEvent<{start?:Quality,samples?:Float32Array}>)=>{
  try {
    if (start) {
      const response = await fetch(address)
      if (!response.ok) throw Error(String(response.status))
      lame = await createLame(await response.arrayBuffer(),start)
      postMessage({data:new Uint8Array(0)})
    } else postMessage({data:samples ? lame!.encode(samples) : lame!.end()})
  } catch (error) {
    console.error(error)
    postMessage({})
  }
})
