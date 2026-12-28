// A piece of decoded sound around the hand. Data begins at the second "from".
export type Piece = {from:number,rate:number,data:Int16Array|Float32Array}
type Read = (from:number)=>Promise<Piece|undefined>

const before = 6, margin = 2, pause = 80

// Keeps the piece around the hand ready. The next one is read before the hand leaves this one.
export function createPlatterSound(read:Read,now=()=>performance.now()) {
  let piece:Piece|undefined
  let busy = false, last = -Infinity
  function near(position:number,duration:number) {
    const end = piece ? piece.from+piece.data.length/piece.rate : 0
    const enough = piece && (piece.from===0 || position>=piece.from+margin) && (end>=duration-.1 || position<=end-margin)
    if (!enough && !busy && now()-last>=pause) {
      busy = true
      last = now()
      read(Math.max(0,position-before)).then(next=>{
        if (next?.data.length) piece = next
      }).catch(()=>{ /* The next movement asks again. */ }).finally(()=>{busy = false})
    }
    return piece
  }
  return {near}
}
