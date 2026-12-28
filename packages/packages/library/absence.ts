import { connections } from '../connections/connections'
import type { Track } from '../sources/local'
import { tr } from '../language/translate.mjs'

// Why a track cannot be played now.
export function absence({away,source}:Track) {
  const name = connections.name(source)
  if (away==='gone') return tr('Piesa nu mai există pe {name}',{name})
  if (away==='offline') return tr('{name} nu este conectat',{name})
  if (away==='busy') return tr('Caut piesa pe {name}…',{name})
  return tr('Fișier lipsă')
}
