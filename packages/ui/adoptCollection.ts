import { restore, type Playlist, type Program, type Request } from '../sources/desktop'
import type { Track } from '../sources/local'
import { markers } from '../sources/markers.mjs'
import { programs } from '../library/programs'
import { plural, tr } from '../language/translate.mjs'

type Say = Record<'say'|'warn',(text:string)=>void>
const amount = (n:number)=>plural(n,'o piesă','{count} piese','{count} de piese')

// Brings the tracks, the playlists and the hot cues of another program.
export async function adoptCollection(program:Program,catalog:Map<string,Track>,setLists:(lists:Playlist[])=>void,
  {say,warn}:Say) {
  try {
    const result = await window.deckforge?.importCollection(program)
    if (!result) return false
    const {rows,lists,cues,made,missed,refused} = result
    for (const row of rows) catalog.set(row.id,restore(row))
    markers.restore(cues)
    setLists(lists)
    const text = [
      tr('{program}: {amount}.',{program:programs[program].name,amount:amount(rows.length)}),
      made && plural(made,'Un playlist nou.','{count} playlisturi noi.','{count} de playlisturi noi.'),
      missed && tr('Nu am găsit {amount}.',{amount:amount(missed)}),
      refused && tr('Nu pot reda {amount}: format neacceptat sau piesă din streaming.',{amount:amount(refused)})
    ].filter(Boolean).join(' ')
    if (missed || refused) warn(text)
    else say(text)
    return true
  } catch {
    warn(tr('Nu am putut citi colecția.')+' '+tr(programs[program].help))
    return false
  }
}

export async function handCollection(request:Request,{say,warn}:Say) {
  try {
    const result = await window.deckforge?.exportCollection(request)
    if (!result) return
    const {name,count,made,refused} = result
    // Tracks of servers are named by a long key, the local ones by a number.
    const away = new Set(request.lists.flatMap(list=>list.tracks).filter(id=>!/^\d+$/.test(id))).size
    const text = [
      tr('Am exportat {amount} în „{name}”.',{amount:amount(count),name}),
      request.all && made && plural(made,'Un playlist.','{count} playlisturi.','{count} de playlisturi.'),
      refused && tr('Rekordbox nu poate reda {amount}, din cauza formatului.',{amount:amount(refused)}),
      away && tr('Au rămas pe dinafară piesele de pe servere: {count}.',{count:away})
    ].filter(Boolean).join(' ')
    if (refused || away) warn(text)
    else say(text)
  } catch {warn(tr('Nu am putut scrie fișierul. Verifică directorul ales.'))}
}
