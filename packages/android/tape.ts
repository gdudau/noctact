import type { Chosen } from '../recording/format'
import type { RecordingBridge, Saved } from '../recording/bridge'
import { explain, told } from '../recording/explain.cjs'
import { label, reserve, session } from '../recording/session.cjs'
import { wavFile } from '../recording/wavFile.cjs'
import { tr } from '../language/translate.mjs'
import { host, read } from './host.ts'
import { openEncoder } from './mp3/encoder.ts'
import { mp3File } from './mp3/mp3File.ts'

const piece = 0x6000
function base64(data:Uint8Array) {
  let text = ''
  for (let i=0;i<data.length;i+=piece) text += String.fromCharCode(...data.subarray(i,i+piece))
  return btoa(text)
}
// The part of a file handle that the recorder uses. Android creates the file in Music/NOCTACT.
const file = {
  async write(data:Uint8Array,offset:number,length:number,position:number) {
    read(host().write(base64(data.subarray(offset,offset+length)),position))
    return {bytesWritten:length}
  },
  async datasync() {read(host().seal(-1))},
  async truncate(size:number) {read(host().seal(size))},
  async close() {read(host().end(true))}
}
const free = async()=>host().room()

type Tape = {write(samples:Float32Array):void,finish():Promise<Saved>}

export function createTape(encoder=openEncoder):RecordingBridge {
  let tape:Tape|undefined, starting = false
  let ended:(saved:Saved)=>void = ()=>{}
  return {
    plain:true,
    async start(rate:number,chosen:Chosen) {
      if (tape || starting) return {problem:tr('O înregistrare este deja pornită.')}
      starting = true
      try {
        if (await free()<reserve*2) throw Object.assign(Error(),{code:'ENOSPC'})
        const title = label(new Date()), name = title+'.'+chosen.type
        read(host().record(name))
        const output = await (chosen.type==='mp3' ? mp3File({file,title},rate,chosen,encoder) :
          wavFile({file},rate,chosen,{})).catch((error:unknown)=>{
          host().end(false)
          throw error
        })
        const next = (session as (parts:object)=>Tape)({name,file,output,free,failed(saved:Saved) {
          if (tape===next) tape = undefined
          ended(told(saved))
        }})
        tape = next
        return {name}
      } catch (error) {
        console.error(error)
        return {problem:explain((error as {code?:string}).code)}
      } finally {starting = false}
    },
    write:block=>tape?.write(new Float32Array(block)),
    async stop() {
      const current = tape
      tape = undefined
      return current ? told(await current.finish()) : null
    },
    mp3:async()=>true,
    open:async()=>false,
    onEnd(listener) {
      ended = listener
      return ()=>{ended = ()=>{}}
    }
  }
}
