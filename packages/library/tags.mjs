import { word } from '../language/translate.mjs'

// Eight labels, kept as the bits of one number. Without a name of its own, a label is called by its colour.
export const tags = [
  ['#ff5f66',word('Roșu')],['#ff9f43',word('Portocaliu')],['#ffe05c',word('Galben')],['#62df86',word('Verde')],
  ['#3fd6d4',word('Turcoaz')],['#5ea3ff',word('Albastru')],['#b483ff',word('Mov')],['#ff7ac8',word('Roz')]
]
/** @param {number|null|undefined} mask @param {number} slot */
export const tagged = (mask,slot)=>((mask??0)>>slot&1)===1
/** @param {number|null|undefined} mask @param {number} slot @param {boolean} on */
export const marked = (mask,slot,on)=>on ? (mask??0)|1<<slot : (mask??0)&~(1<<slot)
