// A load refused by a playing deck is explained on that deck, where the eyes are, not only under the library.
const decks = new Map<number,(text:string)=>void>()
export const refusals = {
  tell:(index:number,text:string)=>decks.get(index)?.(text),
  listen(index:number,run:(text:string)=>void) {
    decks.set(index,run)
    return ()=>{decks.delete(index)}
  }
}
