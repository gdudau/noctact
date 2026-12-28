import { named } from '../audio/harmony.mjs'
import { tr } from '../language/translate.mjs'
import type { Track } from '../sources/local'
import type { Upkeep } from '../ui/useUpkeep'
import { both } from './keys'

// Minor keys on the first two rows, major keys below, in the order of the Camelot wheel.
const codes = ['A','B'].flatMap(letter=>Array.from({length:12},(_,i)=>i+1+letter))

// Automatic returns to the tag of the file or to the estimate.
export function KeyPicker({track,chooseKey,done}:{track:Track,chooseKey:Upkeep['chooseKey'],done?:()=>void}) {
  const choose = (key:string|null)=>()=>{
    done?.()
    void chooseKey(track,key)
  }
  return <div className="keyPicker" role="group" aria-label={tr('Tonalitatea piesei {name}',{name:track.name})}>
    <button aria-pressed={!track.userKey} onClick={choose(null)}>
      {track.autoKey ? tr('Automat: {key}',{key:both(track.autoKey)}) : tr('Automat')}</button>
    {codes.map(code=><button key={code} title={named(code)} aria-label={both(code)} aria-pressed={track.userKey===code}
      onClick={choose(code)}>{code}</button>)}
  </div>
}
