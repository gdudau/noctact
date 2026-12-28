// Height of the platter area. The rest of the console and the list follow from it.
export const least = 174
const reserved = 490
const step = 12

export const most = (height:number)=>Math.max(200,height-reserved)
export const usual = (height:number)=>Math.round(Math.min(296,Math.max(200,height*.26)))
export const fit = (value:number,height:number)=>Math.round(Math.min(most(height),Math.max(least,value)))
export const css = (value:number)=>'clamp('+least+'px,'+value+'px,max(200px,100dvh - '+reserved+'px))'

// Undefined leaves the key to the other commands. Null returns to the automatic height.
export function press(key:string,value:number,height:number) {
  switch (key) {
    case 'ArrowUp': return fit(value-step,height)
    case 'ArrowDown': return fit(value+step,height)
    case 'Home': return least
    case 'End': return most(height)
    case 'Enter': return null
  }
}
