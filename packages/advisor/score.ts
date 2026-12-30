import { fits } from '../audio/harmony.mjs'

export type Song = {bpm?:number|null,key?:string|null,energy?:number|null}
// How the energy of the set should move with the next track.
export const directions = ['keep','raise','lower'] as const
export type Direction = typeof directions[number]
export type Reasons = {
  // How much the tempo of the next track must change, as a share: .012 is +1.2%.
  change:number,
  // Null when one of the keys is not known.
  harmony:boolean|null,
  // The difference of energy, from -9 to 9. Null when one of them is not known.
  lift:number|null,
  rating:number,
  // How many times it already came after the current track.
  followed:number
}

// A larger change of tempo is heard as another song.
export const reach = .08
// Energy is only an estimate, so it cannot outweigh the tempo or the key.
const weights = {tempo:35,harmony:30,energy:15,rating:10,history:10}
// The best difference of energy for each direction. Four steps further nothing is left of the points.
const aims = {keep:0,raise:2,lower:-2}
const span = 4
// Below this, neither the tempo nor the key says that the tracks belong together.
export const enough = 50

// Half and double time count too, as 87 mixes with 174 BPM.
export function tempoChange(heard:number,bpm:number) {
  return [1,.5,2].map(factor=>heard*factor/bpm-1).reduce((best,next)=>Math.abs(next)<Math.abs(best) ? next : best)
}

// Undefined when the tempos are too far apart or not known.
export function compare(heard:Song,next:Song,{rating=0,followed=0,direction='keep'}:{
  rating?:number,followed?:number,direction?:Direction
}={}):{score:number,reasons:Reasons}|undefined {
  if (!(heard.bpm!>0) || !(next.bpm!>0)) return
  const change = tempoChange(heard.bpm!,next.bpm!)
  if (Math.abs(change)>reach) return
  const harmony = fits(heard.key,next.key)
  const lift = heard.energy && next.energy ? next.energy-heard.energy : null
  // What is not known counts half: neither praise nor blame.
  const score = weights.tempo*(1-Math.abs(change)/reach)+
    weights.harmony*(harmony===null ? .5 : +harmony)+
    weights.energy*(lift===null ? .5 : Math.max(0,1-Math.abs(lift-aims[direction])/span))+
    weights.rating*(rating ? rating/5 : .5)+
    weights.history*Math.min(1,followed/2)
  return {score,reasons:{change,harmony,lift,rating,followed}}
}
