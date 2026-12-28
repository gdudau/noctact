import { word } from '../language/translate.mjs'
import { readMp3, usualMp3, type Mp3 } from './mp3.ts'

export type Wav = {format:string,bits:number,rate:number}
// The number is the format tag written in the file.
export const formats = [
  {id:'pcm',name:'PCM (0x0001)',bits:[16,24,32],hint:word('Se deschide în orice program.')},
  {id:'float',name:'IEEE float (0x0003)',bits:[32],hint:word('Vârfurile nu se taie. Potrivit pentru editare ulterioară.')},
  {id:'extensible',name:'Extensible PCM (0xFFFE)',bits:[16,24,32],hint:word('Forma recomandată de Microsoft peste 16 biți. Unele programe vechi nu o citesc.')}
]
export const rates = [44100,48000,88200,96000]
// Zero keeps the rate of the mix, so nothing is converted.
export const usualWav:Wav = {format:'pcm',bits:16,rate:0}

export function readWav(data?:Partial<Wav>|null):Wav {
  const kind = formats.find(({id})=>id===data?.format)??formats[0]
  return {
    format:kind.id,
    bits:kind.bits.includes(data?.bits??0) ? data!.bits! : kind.bits[0],
    rate:rates.includes(data?.rate??0) ? data!.rate! : 0
  }
}

// Megabytes per hour, and the hours that fit in the 4 GB of a WAV file.
export function weight({bits,rate}:Wav,mix:number) {
  const hourly = (rate||mix)*2*bits/8*3600
  return {size:Math.round(hourly/1e7)*10,hours:Math.floor(2**32/hourly*10)/10}
}

// Both kinds keep their settings, so changing the type back loses nothing.
export type Taping = {type:'wav'|'mp3',wav:Wav,mp3:Mp3}
export type Chosen = ({type:'wav'}&Wav)|({type:'mp3'}&Mp3)
export const usualTaping:Taping = {type:'wav',wav:usualWav,mp3:usualMp3}
export function readTaping(data?:{type?:string,wav?:Partial<Wav>,mp3?:Partial<Mp3>}|null):Taping {
  return {type:data?.type==='mp3' ? 'mp3' : 'wav',wav:readWav(data?.wav),mp3:readMp3(data?.mp3)}
}
export const chosen = ({type,wav,mp3}:Taping):Chosen=>type==='mp3' ? {type,...mp3} : {type:'wav',...wav}
