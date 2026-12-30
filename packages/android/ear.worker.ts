import { estimate } from '../audio/estimate.mjs'

// Away from the page, so the console and the sound do not wait for the analysis.
addEventListener('message',async({data:{id,address}}:MessageEvent<{id:string,address:string}>)=>{
  try {
    const response = await fetch(address)
    if (!response.ok) throw Error(String(response.status))
    const sound = await response.arrayBuffer()
    postMessage({id,facts:estimate(new Int16Array(sound,0,sound.byteLength>>1))})
  } catch {postMessage({id})}
})
