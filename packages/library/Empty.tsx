import { BookOpen, FolderOpen, Music2 } from 'lucide-react'
import type { Source } from '../connections/useCatalog'
import { More } from '../connections/Connection'
import { Import } from '../ui/Import'
import { onDevice } from '../sources/device'
import { tr } from '../language/translate.mjs'

export type Start = {folder:()=>void,add:(files:FileList)=>void,guide:()=>void}

// start is given only while the library has no tracks at all.
export function Empty({source,filter,playlist,smart,deck,start}:{source?:Source,filter:string,playlist:boolean,smart:boolean,deck?:string,start?:Start}) {
  function text() {
    if (source?.busy) return tr('Încarc lista…')
    if (source?.error) return tr('Verifică sesiunea {name}.',{name:source.session?.name})
    if (deck) return tr('Nicio piesă compatibilă cu deck {deck}. Piesele fără tonalitate cunoscută sunt ascunse.',{deck})
    if (source) return tr('Nicio piesă în rezultate.')
    if (filter) return tr('Nicio piesă găsită')
    if (smart) return tr('Nicio piesă nu se potrivește acum cu regulile acestui playlist.')
    return tr('Selectează piese din „Toate piesele” sau de pe un server conectat și trage-le peste playlist, în Explorer.')
  }
  if (!start || source || playlist) return <div className="empty"><Music2 size={19}/>{text()}{source && !deck && <More source={source}/>}</div>
  return <div className="empty start">
    <p><strong>{tr('Biblioteca este goală')}</strong>{onDevice() ? tr('NOCTACT adaugă muzica pe care o găsește Android pe acest dispozitiv. Fișierele rămân la locul lor.') :
      tr('Alege directorul cu muzică sau trage aici directoare și fișiere audio. Fișierele rămân la locul lor.')}</p>
    <div>
      <button className="primary" onClick={start.folder}><FolderOpen size={16}/>{onDevice() ? tr('Adaugă muzica') : tr('Alege directorul cu muzică')}</button>
      <Import add={start.add}/>
      <button onClick={start.guide}><BookOpen size={16}/>{tr('Primul mix, pas cu pas')}</button>
    </div>
  </div>
}
