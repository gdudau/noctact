import { defaults, parse, transport, type Profiles } from './layout.ts'

export const storage = 'deckforge.keyboard.v3'

// Older profiles receive commands added later, only on keys that are still free.
export function readProfiles(read:(key:string)=>string|null):Profiles {
  const current = read(storage)
  if (current!==null) return parse(current)
  const second = read('deckforge.keyboard.v2')
  return second!==null ? parse(second,transport) : parse(read('deckforge.keyboard.v1'),defaults)
}
