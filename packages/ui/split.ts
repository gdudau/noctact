// Height of the platter area. The rest of the console and the list follow from it.
export const least = 174
// Fingers need taller rows, so on a touch screen the platters stop shrinking earlier.
const sizes = {mouse:{least,room:200,share:.26,reserved:490},touch:{least:220,room:220,share:.32,reserved:540}}
const pick = (touch:boolean)=>sizes[touch ? 'touch' : 'mouse']
export const lowest = (touch=false)=>pick(touch).least
const step = 12

export const most = (height:number,touch=false)=>Math.max(pick(touch).room,height-pick(touch).reserved)
export const usual = (height:number,touch=false)=>Math.round(Math.min(296,Math.max(pick(touch).room,height*pick(touch).share)))
export const fit = (value:number,height:number,touch=false)=>Math.round(Math.min(most(height,touch),Math.max(lowest(touch),value)))
export function css(value:number,touch=false) {
  const {room,reserved} = pick(touch)
  return 'clamp('+lowest(touch)+'px,'+value+'px,max('+room+'px,100dvh - '+reserved+'px))'
}

// Undefined leaves the key to the other commands. Null returns to the automatic height.
export function press(key:string,value:number,height:number,touch=false) {
  switch (key) {
    case 'ArrowUp': return fit(value-step,height,touch)
    case 'ArrowDown': return fit(value+step,height,touch)
    case 'Home': return lowest(touch)
    case 'End': return most(height,touch)
    case 'Enter': return null
  }
}
