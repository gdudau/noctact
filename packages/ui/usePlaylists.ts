import { useRef, useState, type RefObject } from 'react'
import { restore, type Change, type Playlist, type Program, type Request } from '../sources/desktop'
import type { Track } from '../sources/local'
import type { Finding } from './useFindings'
import { memberId, members } from '../library/members'
import { adoptCollection, handCollection } from './adoptCollection'
import { askCheck } from './useUpkeep'
import { plural, tr } from '../language/translate.mjs'

type Say = Record<'say'|'warn',(text:string)=>void>
const amount = (n:number)=>plural(n,'o piesă','{count} piese','{count} de piese')

export function usePlaylists(catalog:RefObject<Map<string,Track>>,publish:()=>void,{say,warn}:Say) {
  const [lists,setLists] = useState<Playlist[]>([])
  const desktop = window.deckforge
  const taught = useRef(new Map<string,string>())
  function report({action,id,name}:Change,next:Playlist[]) {
    if (action!=='add' && action!=='create') return
    const list = next.find(item=>action==='add' ? item.id===id : item.name===name?.trim())
    if (!list) return
    const before = lists.find(item=>item.id===list.id)?.tracks.length??0
    const added = list.tracks.length-before
    if (added) say(tr('Am adăugat {amount} în „{name}”.',{amount:amount(added),name:list.name}))
    else if (action==='add') say(tr('Selecția este deja în „{name}”.',{name:list.name}))
  }
  async function change(action:Change) {
    if (!desktop) return
    try {
      const next = await desktop.playlist(action)
      setLists(next)
      report(action,next)
      return next
    } catch {
      warn(action.name ? tr('Nu am putut salva playlistul. Verifică dacă numele este unic.') :
        tr('Nu am putut actualiza playlistul. Încearcă din nou.'))
    }
  }
  // Returns the new playlist, so the library can open it.
  async function load() {
    try {
      const result = await desktop?.importList()
      if (!result) return
      const {rows,missed,id,name,lists:next} = result
      if (!id || !next) {
        warn(tr('Nu am găsit nicio piesă din acest playlist pe disc sau în bibliotecă.'))
        return
      }
      for (const row of rows) catalog.current.set(row.id,restore(row))
      setLists(next)
      publish()
      askCheck()
      const text = tr('Playlistul „{name}” are {amount}.',{name,amount:amount(new Set(rows.map(row=>row.id)).size)})
      if (missed) warn(text+' '+tr('Nu am găsit {amount}.',{amount:amount(missed)}))
      else say(text)
      return id
    } catch {warn(tr('Nu am putut citi playlistul. Alege un fișier M3U sau M3U8.'))}
  }
  async function adopt(program:Program) {
    if (!await adoptCollection(program,catalog.current,setLists,{say,warn})) return
    publish()
    askCheck()
  }
  async function save(id:number) {
    try {
      const result = await desktop?.exportList(id)
      if (!result) return
      const text = tr('Am exportat {amount} în „{name}”.',{amount:amount(result.count),name:result.name})
      if (result.away) warn(text+' '+tr('Fișierul M3U nu poate cuprinde piese de pe servere. Am lăsat pe dinafară {amount}.',{amount:amount(result.away)}))
      else say(text)
    } catch {warn(tr('Nu am putut scrie fișierul. Verifică directorul ales.'))}
  }
  // Connections rarely tell the tempo or the key. What the deck measures is kept, also for tracks outside the playlists.
  function learn(track:Track,{bpm,autoKey}:Finding) {
    const key = memberId(track), facts = [bpm?.toFixed(2),autoKey].join(' ')
    if (!bpm && !autoKey || taught.current.get(key)===facts) return
    taught.current.set(key,facts)
    desktop?.measure(key,{bpm,musicalKey:autoKey},members([track]).guests[0]).then(setLists).catch(()=>warn(tr('Nu am putut salva analiza în playlist.')))
  }
  return {lists,setLists,learn,change,files:{load,save,adopt,hand:(request:Request)=>handCollection(request,{say,warn})}}
}
export type ListFiles = ReturnType<typeof usePlaylists>['files']
