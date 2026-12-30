import { tr } from '../language/translate.mjs'
import { soundAddress } from './device.ts'
import type { Track } from './local'
import type { Rules } from '../library/smart'
import type { Log, Play } from '../history/plays'

export type Entry = Omit<Track,'file'> & {size:number, modified:number, filename:string, indexed:number}
// A track of a connection inside a local playlist, as it was last seen.
export type Guest = {key:string,source:string,name:string,artist:string|null,album:string|null,
  duration:number|null,bpm:number|null,musicalKey:string|null,userKey:string|null,rating:number|null,tags:number|null,energy?:number|null}
// How far the analysis of the catalog of a server is. The scope says whose tracks they are.
export type Survey = {scope:string,rows:Guest[],done:number,total:number,active:boolean}
// Rules make a playlist smart. Its tracks are found by the page.
export type Playlist = {id:number,name:string,rules?:Rules|null,tracks:string[],guests:Guest[]}
export type Change = {action:'create'|'rename'|'delete'|'add'|'remove'|'order'|'rules',rules?:Rules,id?:number,name?:string,tracks?:string[],guests?:Guest[]}
export type Imported = {rows:Entry[],missed:number,id?:number,name?:string,lists?:Playlist[]}
export type Program = 'rekordbox'|'traktor'|'serato'
// The files left out: not found on this computer, or streams and formats that cannot be played.
export type Collection = {rows:Entry[],lists:Playlist[],cues:Cue[],made:number,missed:number,refused:number}
export type Request = {lists:{name:string,tracks:string[]}[],all:boolean,from:string,to:string}
type Update = {rows:Entry[], remaining:number, failures:number, listening?:boolean}
type Cue = {id:string,slot:number,position:number}

declare global {
  interface Window {
    deckforge?: {
      // Only on a tablet. The scan gives nothing when the person does not allow it.
      device?:true
      scan?():Promise<Entry[]|null>
      outputs?:import('../ui/probe').Trial
      // The background work leaves more room while music plays.
      playing?(on:boolean):void
      // Where the page itself has no Web MIDI.
      midi?():Promise<MIDIAccess>
      connections?:import('../connections/model').Bridge
      extensions?:import("../extension-sdk").ExtensionBridge
      recording:import('../recording/bridge').RecordingBridge
      language(id:string):void
      languages():Promise<{id:string,name:string,texts:object}[]>
      themes():Promise<{id:string,name:string,base:'dark'|'light',colors:Record<string,string>}[]>
      onThemes(listener:()=>void):()=>void
      theme(screen:string):void
      onLanguages(listener:()=>void):()=>void
      metrics():Promise<{cpu:number,ram:number}>
      peaks(index:number,id:string,seconds:number):Promise<import('../ui/useWave').Analysis|null>
      // Decoded sound from the given second: 16 bits, one channel, 24 kHz.
      sound?(index:number,id:string,from:number):Promise<Uint8Array|null>
      kept():Promise<Record<string,string>>
      keep(changes:Record<string,string|null>):Promise<void>
      cancel(index:number):void
      snapshot():Promise<{tracks:Entry[],lists:Playlist[],cues:Cue[],tagNames:string[]}>
      cue(id:string,slot:number,time:number|null):Promise<void>
      // Null when the whole track has no beat.
      tempo(id:string,bpm:number|null):Promise<void>
      energy(id:string,value:number|null):Promise<void>
      // Only on a computer, where the analysis of the whole library is a choice.
      listen?(on:boolean):Promise<void>
      grid(id:string,bpm:number|null,offset:number|null,bar:number|null):Promise<Entry>
      importFiles(files:File[]):Promise<Entry[]>
      onUpdates(listener:(update:Update)=>void):()=>void
      missing():Promise<string[]>
      remove(ids:string[]):Promise<Playlist[]>
      locate(id:string):Promise<{rows:Entry[],error?:'DUPLICATE'|'INVALID'}|null>
      playlist(change:Change):Promise<Playlist[]>
      key(id:string,key:string|null):Promise<void>
      history():Promise<Log>
      played(play:Omit<Play,'id'|'part'|'played'> & {at:number}):Promise<Log>
      editHistory(action:'close'|'delete',part?:number):Promise<Log>
      guestKey(id:string,key:string|null):Promise<Playlist[]>
      rate(ids:string[],rating:number|null):Promise<Playlist[]>
      tag(ids:string[],slot:number,on:boolean):Promise<Playlist[]>
      nameTag(slot:number,name:string):Promise<void>
      measure(key:string,facts:{bpm?:number,musicalKey?:string|null},guest?:Guest):Promise<Playlist[]>
      // Everything learned about the tracks of one account.
      distant(scope:string):Promise<Guest[]>
      survey?(on:boolean):Promise<void>
      onSurvey?(listener:(news:Survey)=>void):()=>void
      // Only on a computer. The check runs until it ends or is stopped, and what it found is kept.
      checkup?(on:boolean):Promise<void>
      findings?():Promise<import('../checkup/report').Findings>
      onCheckup?(listener:(news:{active:boolean,left:number})=>void):()=>void
      importList():Promise<Imported|null>
      importCollection(program:Program):Promise<Collection|null>
      exportCollection(request:Request):Promise<{name:string,count:number,made:number,refused:number}|null>
      exportList(id:number):Promise<{name:string,count:number,away:number}|null>
    }
  }
}

export function restore(row:Entry):Track {
  const url = soundAddress(row.id)
  return {...row,url,file:{
    size:row.size,
    async arrayBuffer(){
      const response = await fetch(url)
      if (!response.ok) throw Error(tr('Fișier indisponibil'))
      return response.arrayBuffer()
    }
  }}
}
