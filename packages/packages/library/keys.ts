import { named } from '../audio/harmony.mjs'
import { tr } from '../language/translate.mjs'
import type { Track } from '../sources/local'

export type Keys = Pick<Track,'userKey'|'autoKey'|'heard'>

// The choice of the user stays first, then the tag, then what was heard.
export function withKeys(track:Track,change:Keys):Track {
  const next = {...track,...change}
  return {...next,musicalKey:next.userKey??next.autoKey??null}
}

const both = (key:string)=>named(key) && named(key)!==key ? key+' · '+named(key) : key

export function keyTitle({musicalKey,userKey,heard}:Track) {
  if (!musicalKey) return ''
  const origin = userKey ? tr('aleasă de tine') : heard ? tr('estimată') : ''
  return both(musicalKey)+(origin && ' · '+origin)
}
export {both}
