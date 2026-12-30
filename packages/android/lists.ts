import { dirname } from './path.ts'
import { fileName, format, gather } from '../../apps/desktop/m3uText.cjs'
import { tr } from '../language/translate.mjs'
import { ask, host } from './host.ts'

type File = {path:string,size:number,modified:number}
type Db = Record<string,(...args:any[])=>any>
// The person chooses the file in the window of Android. The path is only a hint about its folder: some places have none.
type Chosen = {name:string,path:string|null}
type Picked = Chosen&{data?:string}
type Lists = {
  open(id:number):void
  create(id:number,name:string):void
  save(id:number,text:string):void
  // What was chosen before the application was closed and started again.
  late(id:number):void
}
const native = ()=>(globalThis as unknown as {noctactLists:Lists}).noctactLists

const pending = 'noctact.list'

export function createLists(db:Db,index:(rows:any[])=>unknown,store:Pick<Storage,'getItem'|'setItem'|'removeItem'>=localStorage) {
  async function load({name,path,data=''}:Picked) {
    // Without the permission, only the tracks of the library are found.
    const music = new Map((await ask(id=>host().music(id)) as File[]|null ?? []).map(file=>[file.path,file]))
    const library = new Map([...db.files() as File[],...music.values()].map(file=>[file.path,file]))
    const result = await gather(db,{
      data:Uint8Array.from(atob(data),c=>c.charCodeAt(0)),
      folder:path ? dirname(path) : '/',name,library:[...library.values()]
    },async(path:string)=>music.get(path) ?? Promise.reject(Error('ENOENT')))
    void index(result.rows)
    return result
  }
  async function save(id:number,{name,path}:Picked) {
    const list = db.entries(id)
    if (!list) throw Error(tr('Playlist inexistent'))
    await ask(question=>native().save(question,format(list.tracks,path)))
    return {name,count:list.tracks.length as number,away:list.away as number}
  }
  return {
    // Finishes what the person began before Android closed the application.
    async resume() {
      try {
        const chosen = await ask(id=>native().late(id)) as Picked|null, id = store.getItem(pending)
        if (chosen?.data!==undefined) await load(chosen)
        else if (chosen && id) await save(+id,chosen)
      } catch { /* The library must open even if the playlist did not succeed. */ }
      store.removeItem(pending)
    },
    async importList() {
      const chosen = await ask(id=>native().open(id)) as Picked|null
      return chosen && load(chosen)
    },
    async exportList(id:number) {
      const list = db.entries(id)
      if (!list) throw Error(tr('Playlist inexistent'))
      store.setItem(pending,String(id))
      try {
        const chosen = await ask(question=>native().create(question,fileName(list.name))) as Picked|null
        return chosen && await save(id,chosen)
      } finally {store.removeItem(pending)}
    }
  }
}
