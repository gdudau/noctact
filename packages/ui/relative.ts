export type Scale = {min:number,max:number,step:number,detent?:number}

export const fineness = .1
const clamp = (value:number,{min,max}:Scale)=>Math.min(max,Math.max(min,value))

// The detent holds zero for a short distance, so neutral is easy to find without looking.
export function read(raw:number,scale:Scale,fine:boolean) {
  const {step,detent=0} = scale
  if (!fine && Math.abs(raw)<detent) return 0
  return +(Math.round(clamp(raw,scale)/step)*step).toFixed(4)
}

// A knob stops at its limit and answers at once on the way back.
// A fader stays under the pointer, so it may run past the limit.
export function advance(raw:number,delta:number,scale:Scale,overrun:boolean) {
  return overrun ? raw+delta : clamp(raw+delta,scale)
}

// One notch is 1. Touchpads send smaller amounts that add up.
export function notches({deltaX,deltaY,deltaMode}:Pick<WheelEvent,'deltaX'|'deltaY'|'deltaMode'>) {
  const amount = deltaY||deltaX
  return -Math.max(-1,Math.min(1,amount/(deltaMode ? 3 : 100)))
}
