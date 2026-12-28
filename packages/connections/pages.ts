import type { Track } from '../sources/local'

// What is already loaded from the catalog of a source. key tells which search and order it belongs to.
export type Loaded = {key:string,tracks:Track[],next:number,total:number}
export const step = 100
export const nothing = (key:string):Loaded=>({key,tracks:[],next:0,total:0})
export const complete = ({next,total}:Loaded)=>next>0 && next>=total

// The server may have received or lost tracks between two pages, so a track already in the list is not repeated.
export function join(old:Loaded,tracks:Track[],total:number):Loaded {
  const known = new Set(old.tracks.map(track=>track.id))
  return {key:old.key,total,next:old.next+step,tracks:[...old.tracks,...tracks.filter(({id})=>!known.has(id) && known.add(id))]}
}
