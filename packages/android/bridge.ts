import { catalog } from '../../apps/desktop/catalog.cjs'
import { createIndexing } from '../../apps/desktop/indexing.cjs'
import { restore, type Entry } from '../sources/desktop'
import { decode } from '../ui/decode'
import { createEar, createHearing } from './ear'
import { ask, host } from './host.ts'
import { musicTags } from '../../apps/desktop/musicTags.cjs'
import { readTags } from './tags/read.ts'
import { retag } from './tags/retag.ts'
import { createLists } from './lists.ts'
import { createTape } from './tape'
import { remoteFile } from './accounts'

type Bridge = NonNullable<Window['deckforge']>
type Tags = Record<'title'|'artist'|'album'|'duration',string|null>&{cover:boolean}
type News = Parameters<Parameters<Bridge['onUpdates']>[0]>[0]
type File = {path:string,size:number,modified:number}
// Asks for a listener and never calls it: nothing of this kind can be installed here.
const silent = ()=>()=>{}
const nothing = async()=>null
const own = '/Music/NOCTACT/'

// A damaged tag must not hide the track.
const musical = (path:string,size:number)=>readTags(async(at,length)=>
  Uint8Array.from(atob(await ask(id=>host().part(id,path,at,length)) as string),c=>c.charCodeAt(0)),size)
  .catch(()=>({})).then(musicTags)
async function probe(path:string) {
  const {duration,cover,...texts} = await ask(id=>host().tags(id,path)) as Tags
  // The picture stays in its file. The library only remembers that there is one.
  const music = await musical(path,Infinity)
  return {...texts,...music,tagBpm:music.bpm,duration:Number(duration)/1000||null,cover:cover ? 1 : null}
}

// The library of the desktop application, running inside the page. Only the disk and SQLite belong to Android.
export function createBridge():Bridge {
  // The library checks its values by itself.
  const db = catalog('noctact') as unknown as Record<string,(...args:any[])=>any>
  const listeners = new Set<Parameters<Bridge['onUpdates']>[0]>()
  const tellAll = (data:News)=>listeners.forEach(tell=>tell(data))
  const jobs:(AbortController|undefined)[] = []
  const index = createIndexing({db,probe,signal:new AbortController().signal,
    send(data:News) {
      tellAll(data)
      if (!data.remaining) void ear.start()
    }})
  const ear = createEar({db:db as unknown as Parameters<typeof createEar>[0]['db'],hear:createHearing(),send:tellAll})
  // The page expects promises, so an error of the library becomes a refused one.
  const later = (work:(...args:any[])=>any)=>async(...args:unknown[])=>work(...args)
  const lists = ()=>db.snapshot().lists
  const playlists = createLists(db,index)
  return {
    device:true,
    recording:createTape(),
    // Replaced in start.ts, where the connections are.
    language() {},
    languages:async()=>[],
    onLanguages:silent,
    themes:async()=>[],
    onThemes:silent,
    theme() {},
    metrics:()=>Promise.reject(Error()),
    playing(on) {
      ear.playing(on)
      host().playing(on)
    },
    snapshot:later(async()=>{
      await playlists.resume()
      const data = db.snapshot()
      void index(data.tracks)
      // Otherwise it starts after the names were read.
      void retag(db as unknown as Parameters<typeof retag>[0],musical,tellAll,localStorage).then(()=>{
        if (data.tracks.every(({indexed}:Entry)=>indexed)) return ear.start()
      })
      return data
    }),
    // Nothing means that the person did not allow it.
    async scan() {
      const files = await ask(id=>host().music(id)) as File[]|null
      if (!files) return null
      const rows = db.insert(files.filter(({path})=>!path.includes(own))) as Entry[]
      void index(rows)
      return rows
    },
    importFiles:async()=>[],
    onUpdates(listener) {
      listeners.add(listener)
      return ()=>{listeners.delete(listener)}
    },
    async missing() {
      const files = db.files() as {id:string,path:string}[]
      const lost = await ask(id=>host().lost(id,JSON.stringify(files.map(({path})=>path)))) as number[]
      return lost.map(i=>files[i].id)
    },
    remove:later(ids=>{
      db.remove(ids)
      return lists()
    }),
    async peaks(deck,id,seconds) {
      const remote = id.includes(':'), row = remote ? undefined : db.row(id) as Entry|undefined
      if (!remote && !row) return null
      jobs[deck]?.abort()
      const job = jobs[deck] = new AbortController()
      const file = row ? restore(row).file : remoteFile(id,job.signal)
      const found = await decode(file,seconds,job.signal)
      if (!found || job.signal.aborted) return null
      if (row && found.level) db.level(id,found.level)
      if (row && found.key) db.key(id,found.key)
      return found
    },
    cancel:deck=>jobs[deck]?.abort(),
    kept:later(db.kept),
    keep:later(db.keep),
    cue:later(db.cue),
    tempo:later(db.tempo),
    grid:later(db.grid),
    energy:later(db.chooseEnergy),
    playlist:later(db.change),
    measure:later(db.measure),
    distant:later(db.distant),
    key:later(db.chooseKey),
    history:later(()=>db.history()),
    played:later(db.played),
    editHistory:later(db.editHistory),
    guestKey:later(db.guestKey),
    rate:later(db.rate),
    tag:later(db.tag),
    nameTag:later(db.nameTag),
    locate:nothing,
    importCollection:nothing,
    exportCollection:nothing,
    importList:playlists.importList,
    exportList:playlists.exportList
  }
}
