import type {Track} from '../sources/local'
import { rank } from '../audio/harmony.mjs'
import { current } from '../language/translate.mjs'

export type Field = 'name'|'artist'|'album'|'bpm'|'musicalKey'|'duration'|'size'|'rating'|'energy'
export type Order = {field:Field,desc:boolean}|null

export function cycle(order:Order,field:Field):Order {
  if (order?.field!==field) return {field,desc:false}
  return order.desc ? null : {field,desc:true}
}

// A connection sorts its whole catalog only by the fields it declares.
export function serverOrder(order:Order,fields:string[]) {
  return order && fields.includes(order.field) ? order : null
}

export function sorted(tracks:Track[],order:Order) {
  if (!order) return tracks
  const {field,desc} = order
  const collator = new Intl.Collator(current(),{numeric:true,sensitivity:'base'})
  function value(t:Track) {
    if (field==='musicalKey') return rank(t.musicalKey)
    return field==='size' ? t.file.size||null : t[field]||null
  }
  return tracks.slice().sort((a,b)=>{
    const x=value(a),y=value(b)
    if (x===null || y===null) return Number(x===null)-Number(y===null)
    const result = typeof x==='number' && typeof y==='number' ? x-y : collator.compare(String(x),String(y))
    return desc ? -result : result
  })
}
