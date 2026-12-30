import type { Entry } from '../../sources/desktop'

type Music = {bpm:number|null,musicalKey:string|null}
type Library = {files():{id:string,path:string,size:number}[],row(id:string):Entry|undefined,retag(row:Entry,music:Music):Entry|undefined}
const mark = 'noctact.tags.v1'
const often = 600

// Versions before 0.45.3 did not read the tempo and the key from the files. Their tracks are opened once more,
// without losing what was already heard. A stop in the middle only means that all of them are read again.
export async function retag(db:Library,read:(path:string,size:number)=>Promise<Music>,
  send:(news:{rows:Entry[],remaining:number,failures:number})=>void,store:Pick<Storage,'getItem'|'setItem'>) {
  if (store.getItem(mark)) return
  const files = db.files()
  let rows:Entry[] = [], last = Date.now()
  for (const [i,{id,path,size}] of files.entries()) {
    const row = db.row(id)
    // A track that was not indexed gets its tags together with its name.
    if (row?.indexed) {
      const music = await read(path,size).catch(()=>undefined)
      const next = music && (music.bpm || music.musicalKey) && db.retag(row,music)
      if (next) rows.push(next)
    }
    if (rows.length && Date.now()-last>often) {
      send({rows,remaining:files.length-i,failures:0})
      rows = []
      last = Date.now()
    }
  }
  store.setItem(mark,'1')
  if (files.length) send({rows,remaining:0,failures:0})
}
