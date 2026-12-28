import type { Message } from './message.ts'
import { allowed, type Mode } from './mapping.ts'
import { pressed, type Kind } from './targets.ts'

export type Result = {control:string,mode:Mode}

function encoding(values:number[]):Mode {
  if (values.every(v=>v>=48 && v<=80)) return 'offset'
  return values.some(v=>v>64 && v<=80) && !values.some(v=>v>80) ? 'signed' : 'twos'
}

// A knob with a position never repeats the same value, an endless one repeats small steps.
function endless(values:number[]) {
  const repeats = values.filter((v,i)=>i && v===values[i-1]).length
  return values.length>=3 && repeats>=(values.length-1)/2 &&
    values.every(v=>v<=16 || v>=112 || (v>=48 && v<=80))
}

// Collects messages while the user moves one control, then picks the busiest one.
export function createCapture(kind:Kind) {
  const seen = new Map<string,Message[]>()
  function add(message:Message) {
    if (message.type==='note' && !message.value) return false
    if (!allowed(kind,message.id).length) return false
    // A resting fader may tremble while a button is pressed.
    if (pressed(kind) && message.type==='cc' && message.value<64) return false
    seen.set(message.id,[...seen.get(message.id)??[],message])
    return true
  }
  function finish():Result|undefined {
    const weight = ([id,list]:[string,Message[]])=>pressed(kind) && id.startsWith('note') ? Infinity : list.length
    const busiest = [...seen].reduce<[string,Message[]]|undefined>((best,item)=>best && weight(best)>=weight(item) ? best : item,undefined)
    if (!busiest) return
    let [control,messages] = busiest
    const {type,channel,number} = messages[0]
    if (pressed(kind)) return {control,mode:'button'}
    if (type==='bend') return {control,mode:'fine'}
    const values = (id:string)=>(seen.get(id)??[]).map(({value})=>value)
    if (kind==='turn') return {control,mode:encoding(values(control))}
    // Precise faders send the coarse part on 0–31 and the fine part 32 numbers higher.
    const coarse = number<32 ? number : number<64 ? number-32 : -1
    const [high,low] = [`cc:${channel}:${coarse}`,`cc:${channel}:${coarse+32}`]
    if (coarse>=0 && seen.has(high) && values(low).length>=values(high).length/2 && values(low).length)
      return {control:high,mode:'fine'}
    return {control,mode:endless(values(control)) ? encoding(values(control)) : 'absolute'}
  }
  return {add,finish}
}
