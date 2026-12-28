export type Ending = 'soon'|'last'|undefined

// How close the end is, in seconds that will really pass at this tempo.
export function ending(time:number,duration:number,rate:number):Ending {
  if (!(duration>0) || !(rate>0)) return
  const left = (duration-time)/rate
  return left<=10 ? 'last' : left<=30 ? 'soon' : undefined
}
