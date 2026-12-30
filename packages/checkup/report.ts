import { current as language, tr } from '../language/translate.mjs'

export type Copy = {id:string,format:string,size:number,rate:number,pressed:boolean}
export type Silence = {id:string,place:'start'|'middle'|'end',seconds:number,at:number}
// What the check of the collection found so far. Left counts the tracks that wait.
export type Findings = {checked:number,left:number,broken:{id:string}[],clipped:{id:string,often:number}[],silent:Silence[],
  cut:{id:string,cut:number}[],doubles:Copy[][]}

const number = (value:number,digits=0)=>value.toLocaleString(language(),{maximumFractionDigits:digits,minimumFractionDigits:digits})
const clock = (seconds:number)=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0')

export function pause({place,seconds,at}:Silence) {
  const values = {seconds:number(seconds),at:clock(at)}
  if (place==='start') return tr('{seconds} s de liniște la început',values)
  if (place==='end') return tr('{seconds} s de liniște la sfârșit',values)
  return tr('{seconds} s de liniște la {at}',values)
}
export const ceiling = (hertz:number)=>tr('Fără înalte peste {value} kHz',{value:number(hertz/1000,1)})
export const distorted = (often:number)=>tr('Vârfuri tăiate: {count} pe minut',{count:number(often)})
export const copy = ({format,size,rate,pressed}:Copy)=>[pressed && tr('posibil MP3'),format.toUpperCase(),number(size/1048576,1)+' MB',number(rate)+' kb/s'].filter(Boolean).join(' · ')
