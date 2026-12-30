import type { Play } from '../history/plays'
import { versions } from '../library/collection.ts'
import { memberId } from '../library/members.ts'
import type { Track } from '../sources/local'
import { compare, type Direction, type Reasons, type Song } from './score.ts'

export type Proposal = {track:Track,score:number,reasons:Reasons}
export const most = 10
// Two tracks of one artist in a row are fine, but they should not fill the list.
const sameArtist = 8

// What the person played right after this track in earlier sets. What AutoMix chose is not a habit. The newest play is first.
export function followers(plays:Play[],key:string) {
  const counts = new Map<string,number>()
  for (let i=1;i<plays.length;i++) {
    const next = plays[i-1]
    if (plays[i].key===key && plays[i].part===next.part && next.key!==key && !next.chosen) counts.set(next.key,(counts.get(next.key)??0)+1)
  }
  return counts
}

const plain = (text?:string|null)=>text?.trim().toLowerCase()??''

// The best tracks to play after the current one. Skip holds the member ids that should not return.
export function propose({current,heard,tracks,plays,skip,direction='keep',count=most}:{
  current:Track,heard:Song,tracks:Track[],plays:Play[],skip:Set<string>,direction?:Direction,count?:number
}):Proposal[] {
  const after = followers(plays,memberId(current))
  const artist = plain(current.artist)
  const found:Proposal[] = []
  for (const track of tracks) {
    if (track.missing || track.away) continue
    // The tempo leaves most of the library out, so it is asked first.
    const id = memberId(track)
    const result = compare(heard,{bpm:track.bpm,key:track.musicalKey,energy:track.energy},
      {rating:track.rating??0,followed:after.get(id)??0,direction})
    if (!result || skip.has(id)) continue
    found.push({track,...result,score:result.score-(artist && plain(track.artist)===artist ? sameArtist : 0)})
  }
  found.sort((a,b)=>b.score-a.score || a.track.name.localeCompare(b.track.name))
  const chosen:Proposal[] = []
  // Another copy or version of a song would only take the place of a real choice.
  for (const next of found) {
    if (chosen.length===count) break
    if (!versions(next.track,[current,...chosen.map(({track})=>track)]).length) chosen.push(next)
  }
  return chosen
}
