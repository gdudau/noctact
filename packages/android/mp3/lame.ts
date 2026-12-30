import { createEncoder } from 'wasm-media-encoders/esnext'

export type Quality = {rate:number,bitrate?:number,quality?:number}
type Settings = Parameters<Awaited<ReturnType<typeof createEncoder<'audio/mpeg'>>>['configure']>[0]

// LAME, as a WebAssembly module. The samples are interleaved stereo.
export async function createLame(module:ArrayBuffer|Uint8Array,{rate,bitrate,quality}:Quality) {
  const lame = await createEncoder('audio/mpeg',module)
  lame.configure({channels:2,sampleRate:rate,outputSampleRate:rate,
    ...bitrate ? {bitrate} : {vbrQuality:quality}} as Settings)
  return {
    // The answer belongs to the encoder until the next call, so it is copied.
    encode(samples:Float32Array) {
      const left = new Float32Array(samples.length/2), right = new Float32Array(samples.length/2)
      for (let i=0;i<left.length;i++) {
        left[i] = samples[2*i]
        right[i] = samples[2*i+1]
      }
      return lame.encode([left,right]).slice()
    },
    end:()=>lame.finalize().slice()
  }
}
export type Lame = Awaited<ReturnType<typeof createLame>>
