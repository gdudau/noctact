import { word } from '../language/translate.mjs'
import type { Program } from '../sources/desktop'

// The programs whose collections can be brought here, and where each keeps its own.
export const programs:Record<Program,{name:string,help:string}> = {
  rekordbox:{name:'Rekordbox',help:word('În Rekordbox, alege File -> Export Collection in xml format, apoi fișierul salvat.')},
  serato:{name:'Serato',help:word('Alege directorul _Serato_, aflat în directorul Music sau pe discul cu piesele.')},
  traktor:{name:'Traktor',help:word('Alege collection.nml, din Documents/Native Instruments/Traktor.')}
}
