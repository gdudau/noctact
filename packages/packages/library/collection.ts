import type {Track} from '../sources/local'

export function append(queue:Track[],track:Track) {
  return queue.some(t=>t.id===track.id)?queue:[...queue,track]
}
export function move(queue:Track[],from:number,to:number) {
  if (!queue[from] || !queue[to]) return queue
  const next = queue.slice()
  next.splice(to,0,...next.splice(from,1))
  return next
}
export function title(name:string) {
  return name.replace(/\s*[(\[][^)\]]*(?:mix|edit|version|rework|dub|bootleg|remaster)[^)\]]*[)\]]/gi,'')
    .replace(/\s+[-–—]\s+.*(?:mix|edit|version|rework|dub|bootleg|remaster).*$/i,'').trim()
}
const normalize = (s:string)=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').trim()
export function versions(track:Track,tracks:Track[]) {
  const base = normalize(title(track.name))
  return tracks.filter(t=>t.id!==track.id && base && normalize(title(t.name))===base &&
    (!t.artist || !track.artist || normalize(t.artist)===normalize(track.artist)))
}
export function span(tracks:Track[],from:string,to:string) {
  const [a,b] = [from,to].map(id=>tracks.findIndex(track=>track.id===id))
  return a<0 ? [to] : tracks.slice(Math.min(a,b),Math.max(a,b)+1).map(track=>track.id)
}
// Moves a group next to another item. The group keeps its own order.
export function arrange(ids:string[],moving:Set<string>,target:string,after:boolean) {
  const at = ids.indexOf(target)+(after?1:0)
  const stay = (id:string)=>!moving.has(id)
  return [...ids.slice(0,at).filter(stay),...ids.filter(id=>moving.has(id)),...ids.slice(at).filter(stay)]
}
