import type { Mp3 } from '../../recording/mp3.ts'
import { mp3Rate } from '../../recording/mp3.ts'
import { resampler } from '../../recording/resample.cjs'
import { put } from '../../recording/wavFile.cjs'
import type { Encoder } from './encoder'
import type { Quality } from './lame'
import { createTable, titled } from './table.ts'

type File = {truncate(size:number):Promise<void>,datasync():Promise<void>}

// The same output as wavFile, but compressed. The table at the start is refreshed at every seal,
// so after a crash the file still opens and shows its length up to the last one.
export async function mp3File({file,title}:{file:File,title:string},mix:number,{mode,bitrate,quality,rate:wanted}:Mp3,
  open:(start:Quality)=>Promise<Encoder>) {
  const rate = wanted || mp3Rate(mix), variable = mode==='vbr'
  const encoder = await open({rate,...variable ? {quality} : {bitrate}})
  const convert = rate===mix ? undefined : resampler(mix,rate)
  const name = titled(title), table = createTable(rate,variable), start = name.length+table.size
  let size = 0, heard = 0
  async function add(data:Uint8Array) {
    await put(file,data,start+size)
    size += data.length
    table.add(data)
  }
  async function seal() {
    await put(file,table.write(),name.length)
    await file.datasync()
  }
  try {
    await put(file,name,0)
    await seal()
  } catch (error) {
    encoder.close()
    throw error
  }
  return {
    seal,
    async append(samples:Float32Array) {
      await add(await encoder.encode(convert ? convert.push(samples) : samples))
      heard += samples.length/2
    },
    async end(whole:boolean) {
      try {
        if (!whole) return
        if (convert) await add(await encoder.encode(convert.end()))
        await add(await encoder.end())
      } finally {
        encoder.close()
        // On a full disk the table stays valid, only shorter.
        await file.truncate(start+size)
        await seal()
      }
    },
    seconds:()=>heard/mix
  }
}
