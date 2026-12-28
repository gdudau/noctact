/** @param {string} hex */
function luminance(hex) {
  const [r,g,b] = [1,3,5].map(at=>parseInt(hex.slice(at,at+2),16)/255).map(x=>x<=.04045 ? x/12.92 : ((x+.055)/1.055)**2.4)
  return .2126*r+.7152*g+.0722*b
}
/** @param {string} a @param {string} b */
export function contrast(a,b) {
  const [low,high] = [luminance(a),luminance(b)].sort((x,y)=>x-y)
  return (high+.05)/(low+.05)
}
// Texts and the surfaces they are read on.
const pairs = [
  ...['screen','panel','list','side','bar','popup','hover','picked','chosen','button-top','button-bottom','field'].map(back=>['ink',back]),
  ...['screen','panel','list','side','bar','well'].map(back=>['dim',back]),
  ['soft','list'],['deck-a','panel'],['deck-b','panel'],['deck-a','list'],['deck-b','list'],['deck-a','button-bottom'],['deck-b','button-bottom'],
  ['on-accent','deck-a'],['on-accent','deck-b'],['note','side'],['fault','panel'],['on-alert','alert']
]
export const enough = 4.5
// The pairs that are hard to read, the worst first.
/** @param {Record<string,string>} colors */
export const weak = colors=>pairs.map(([text,back])=>({text,back,ratio:Math.floor(contrast(colors[text],colors[back])*10)/10}))
  .filter(({ratio})=>ratio<enough).sort((a,b)=>a.ratio-b.ratio)
