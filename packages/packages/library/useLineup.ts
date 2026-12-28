import { flushSync } from 'react-dom'
import type { AutoMix } from '../automix/useAutoMix'
import { connections } from '../connections/connections'
import { asTrack } from '../connections/model'
import type { Session } from '../connections/store'
import { plural, tr } from '../language/translate.mjs'
import type { Playlist } from '../sources/desktop'
import type { Track } from '../sources/local'
import { gather } from './gather'
import type { PanelState } from './Panel'

export type Lineup = (list:Playlist,auto:boolean)=>Promise<void>

// Sends a whole playlist to the Sidelist, or straight to AutoMix.
export function useLineup({tracks,sessions,analyze,panel,automix,say}:{
  tracks:Track[],sessions:Session[],analyze:boolean,panel:PanelState,automix:AutoMix,say:(text:string)=>void
}):Lineup {
  return async(list,auto)=>{
    const {found,left} = await gather(list,tracks,sessions,async(id,keys)=>
      (await connections.catalog(id)?.recall(keys)??[]).map(item=>asTrack(id,item,analyze)))
    if (!found.length) return say(tr('Nicio piesă din „{name}” nu poate fi redată acum.',{name:list.name}))
    if (left) say(plural(left,'O piesă nu este disponibilă acum și a fost omisă.','{count} piese nu sunt disponibile acum și au fost omise.',
      '{count} de piese nu sunt disponibile acum și au fost omise.'))
    if (!auto) return panel.addAll(found)
    const ids = new Set(found.map(track=>track.id))
    // AutoMix reads the list as soon as it starts, so the change must already be in place.
    flushSync(()=>{
      panel.set(old=>[...found,...old.filter(track=>!ids.has(track.id))])
      panel.expand(true)
      panel.choose(3)
    })
    automix.driver.start()
  }
}
