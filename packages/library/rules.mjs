import { tagged } from './tags.mjs'
import { camelot, fits } from '../audio/harmony.mjs'

const amount = (most,least=0)=>value=>typeof value==='number' && Number.isFinite(value) && value>=least && value<=most
const words = value=>typeof value==='string' && !!value.trim() && value.length<=100
const between = check=>({min:check,max:check})
const slot = value=>Number.isInteger(value) && value>=0 && value<8
const text = {has:words,not:words}

// What a rule may ask, and which values it accepts. Durations are in minutes, last plays in days.
export const fields = {
  rating:between(value=>Number.isInteger(value) && value>=0 && value<=5),
  bpm:between(amount(400,1)),
  tag:{with:slot,without:slot},
  key:{fits:value=>!!camelot(value)},
  duration:between(amount(1440)),
  energy:between(amount(10,1)),
  plays:between(value=>Number.isInteger(value) && value>=0 && value<=9999),
  played:{within:amount(3650,1),before:amount(3650,1)},
  title:text,artist:text,album:text,folder:text
}
const most = 20

/** Undefined when something is wrong, so a damaged rule never selects by accident.
 * @returns {{all:boolean,items:{field:string,op:string,value:string|number}[]}|undefined} */
export function readRules(data) {
  const items = data?.items
  if (!Array.isArray(items) || !items.length || items.length>most) return
  const valid = items.every(item=>Object.hasOwn(fields,item?.field) && Object.hasOwn(fields[item.field],item.op) &&
    fields[item.field][item.op](item.value))
  return valid ? {all:data.all!==false,items:items.map(({field,op,value})=>({field,op,value:typeof value==='string' ? value.trim() : value}))} : undefined
}

const day = 86400000
// Plays tells for each track how often and when it was last heard.
export function matcher(rules,plays,now) {
  const tests = rules.items.map(({field,op,value})=>{
    if (field==='tag') return track=>tagged(track.tags,value)===(op==='with')
    if (field==='key') return track=>fits(value,track.musicalKey)
    if (field==='played') return (_,id)=>{
      const recent = (plays.get(id)?.last??-Infinity)>=now-value*day
      return op==='within' ? recent : !recent
    }
    if (typeof value==='string') {
      const part = value.toLowerCase()
      const read = field==='title' ? track=>[track.name,track.filename] : track=>[track[field]]
      return track=>read(track).some(item=>item?.toLowerCase().includes(part))===(op==='has')
    }
    // Without a rating or plays the count is zero. An unknown tempo or duration fits no limit.
    const read = field==='plays' ? (_,id)=>plays.get(id)?.count??0 : field==='rating' ? track=>track.rating??0 :
      field==='energy' ? track=>track.energy ? Math.round(track.energy) : NaN :
      field==='duration' ? track=>track.duration ? track.duration/60 : NaN : track=>track.bpm||NaN
    // The same precision as on screen, so 128.04 counts as 128.
    const round = field==='bpm' ? number=>Math.round(number*10)/10 : number=>number
    return op==='min' ? (track,id)=>round(read(track,id))>=value : (track,id)=>round(read(track,id))<=value
  })
  return (track,id)=>rules.all ? !!tests.length && tests.every(test=>test(track,id)) : tests.some(test=>test(track,id))
}
