import { word } from '../language/translate.mjs'

export type Mp3 = {mode:string,bitrate:number,quality:number,rate:number,joint:boolean}
export const modes = [
  {id:'cbr',name:word('Constant (CBR)'),bitrates:[128,160,192,224,256,320],hint:word('Aceeași rată tot timpul. Cea mai compatibilă cu playere vechi și servicii online.')},
  {id:'vbr',name:word('Variabil (VBR)'),bitrates:[],hint:word('Rata urmează muzica. Cel mai bun raport între calitate și spațiu.')},
  {id:'abr',name:word('Mediu (ABR)'),bitrates:[128,160,192,224,256],hint:word('Rata variază în jurul unei medii, deci mărimea fișierului este previzibilă.')}
]
// The usual average rate of each LAME quality, in kbps.
export const qualities = [{id:0,rate:245},{id:2,rate:190},{id:4,rate:165}]
export const mp3Rates = [32000,44100,48000]
export const usualMp3:Mp3 = {mode:'cbr',bitrate:320,quality:0,rate:0,joint:true}

export function readMp3(data?:Partial<Mp3>|null):Mp3 {
  const mode = modes.find(({id})=>id===data?.mode)??modes[0]
  const best = mode.bitrates.at(-1)??usualMp3.bitrate
  return {
    mode:mode.id,
    bitrate:mode.bitrates.includes(data?.bitrate??0) ? data!.bitrate! : best,
    quality:qualities.some(({id})=>id===data?.quality) ? data!.quality! : 0,
    rate:mp3Rates.includes(data?.rate??0) ? data!.rate! : 0,
    joint:data?.joint!==false
  }
}
// MP3 has no rate above 48 kHz.
export const mp3Rate = (mix:number)=>mp3Rates.includes(mix) ? mix : 48000

// Megabytes per hour.
export function mp3Weight({mode,bitrate,quality}:Mp3) {
  const rate = mode==='vbr' ? qualities.find(({id})=>id===quality)!.rate : bitrate
  return Math.round(rate*.45)
}
