import { alike, distance } from '../audio/print.mjs'

// Two copies of a recording may end differently, but not by more than this.
const apart = 3

// The parts of a name that can hold the title. A wrong one does no harm, because the sound decides.
export function clues(name) {
  const parts = name.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[([][^)\]]*[)\]]/g,' ')
    .split(/\s[-–—]\s/).map(part=>part.replace(/^\s*\d+\s*[.)_-]\s*/,'').replace(/\s(feat|ft|featuring)\b.*$/,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim())
  return [...new Set(parts.filter(part=>part && !/^\d+$/.test(part)))]
}

/** Groups the tracks that are the same recording: a similar title, almost the same length and the same sound.
 * @param {{id:string,names:string[],seconds:number}[]} tracks
 * @param {(id:string)=>Uint32Array|undefined} sound read only for the tracks that have a chance */
export function doubles(tracks,sound) {
  const near = new Map(), leader = new Map(), prints = new Map()
  const head = id=>{
    while (leader.has(id)) id = leader.get(id)
    return id
  }
  const heard = id=>{
    if (!prints.has(id)) prints.set(id,sound(id))
    return prints.get(id)
  }
  for (const track of tracks) for (const clue of new Set(track.names.flatMap(clues))) {
    if (!near.has(clue)) near.set(clue,[])
    near.get(clue).push(track)
  }
  const asked = new Set()
  for (const group of near.values()) {
    group.sort((a,b)=>a.seconds-b.seconds)
    for (let i=0;i<group.length;i++) for (let j=i+1;j<group.length && group[j].seconds-group[i].seconds<=apart;j++) {
      const [a,b] = [group[i].id,group[j].id], pair = a<b ? a+' '+b : b+' '+a
      if (asked.has(pair) || head(a)===head(b)) continue
      asked.add(pair)
      const one = heard(a), other = heard(b)
      if (one && other && distance(one,other)<alike) leader.set(head(b),head(a))
    }
  }
  const found = new Map()
  for (const {id} of tracks) {
    const first = head(id)
    if (!found.has(first)) found.set(first,[])
    found.get(first).push(id)
  }
  return [...found.values()].filter(group=>group.length>1)
}
