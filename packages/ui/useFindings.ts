import { useMemo } from 'react'
import { memberId } from '../library/members'
import type { Track } from '../sources/local'
import type { Choices } from './useKeyChoice'
import type { Wave } from './useWave'

// autoKey is what the file or the analysis says, musicalKey also takes the choice of the user into account.
export type Finding = {bpm?:number,musicalKey?:string|null,autoKey?:string|null}

function keys(track:Track|undefined,wave:Wave,choices:Choices) {
  if (!track) return []
  // A key written in the file stays first. Otherwise the whole track beats the short sample of the import.
  const measured = wave.id===track.id ? wave.key : undefined
  const auto = track.autoKey && !track.heard ? track.autoKey : measured??track.autoKey
  const id = memberId(track)
  return [(id in choices ? choices[id] : track.userKey)??auto,auto]
}

export function useFindings(loaded:(Track|undefined)[],waves:Wave[],choices:Choices):Finding[] {
  const [a,b] = waves.map((wave,i)=>{
    const [key,auto] = keys(loaded[i],wave,choices)
    return [wave.beat?.bpm,key,auto] as const
  })
  return useMemo(()=>[a,b].map(([bpm,musicalKey,autoKey])=>({bpm,musicalKey,autoKey})),[...a,...b])
}
