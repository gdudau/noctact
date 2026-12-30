// The controllers of Android in the form that Web MIDI gives them, so the console does not know the difference.
type Native = {start():boolean,send(port:string,data:string):void}
type Device = {name:string,inputs:string[],outputs:string[]}
type Input = {name:string,state:'connected',onmidimessage?:(event:{data:Uint8Array})=>void}
type Output = {name:string,state:'connected',send(data:ArrayLike<number>):void}
const native = ()=>(globalThis as unknown as {noctactMidi:Native}).noctactMidi

// Android may cut the stream anywhere, put several messages together or leave out a status that repeats.
export function createSplitter(tell:(message:Uint8Array)=>void) {
  let status = 0, data:number[] = []
  return (bytes:Iterable<number>)=>{
    for (const byte of bytes) {
      // The clock may come even in the middle of another message.
      if (byte>=248) continue
      if (byte>=128) {
        // After a system message the bytes are skipped until the next status.
        status = byte<240 ? byte : 0
        data = []
      } else if (status) {
        data.push(byte)
        const kind = status>>4
        if (data.length<(kind===12 || kind===13 ? 1 : 2)) continue
        tell(Uint8Array.of(status,...data))
        data = []
      }
    }
  }
}

export function createMidiAccess() {
  const inputs = new Map<string,Input>(), outputs = new Map<string,Output>()
  const splitters = new Map<string,ReturnType<typeof createSplitter>>()
  const access = {inputs,outputs,onstatechange:undefined as (()=>void)|undefined}
  // Ports that stay keep their objects. The console recognises them by that.
  function ports(devices:Device[]) {
    const left = new Set([...inputs.keys(),...outputs.keys()])
    for (const {name,inputs:heard,outputs:lamps} of devices) {
      for (const id of heard) {
        left.delete(id)
        if (inputs.has(id)) continue
        const port:Input = {name,state:'connected'}
        inputs.set(id,port)
        splitters.set(id,createSplitter(data=>port.onmidimessage?.({data})))
      }
      for (const id of lamps) {
        left.delete(id)
        if (!outputs.has(id)) outputs.set(id,{name,state:'connected',
          send:data=>native().send(id,btoa(String.fromCharCode(...Array.from(data))))})
      }
    }
    for (const id of left) {
      inputs.delete(id)
      outputs.delete(id)
      splitters.delete(id)
    }
    access.onstatechange?.()
  }
  // Pairs of a port and its bytes.
  function heard(news:string[]) {
    for (let i=0;i<news.length;i+=2) splitters.get(news[i])?.(Uint8Array.from(atob(news[i+1]),c=>c.charCodeAt(0)))
  }
  return async()=>{
    Object.assign(globalThis,{noctactPorts:ports,noctactHeard:heard})
    if (!native().start()) throw Error('MIDI')
    return access as unknown as MIDIAccess
  }
}
