import { host, read } from './host.ts'

// The same calls as node:sqlite, answered by the SQLite of Android, so the library has one code for both.
type Value = string|number|null
type Row = Record<string,Value>
// The connection is already set up by the Java side.
const settled = /^PRAGMA\s+(foreign_keys|journal_mode|busy_timeout)\b/i
// Android cannot add functions to SQLite. This is the folder of a path, written in SQL.
const folder = "rtrim(rtrim(path,replace(path,'/','')),'/')"

const ask = (sql:string,values:Value[],rows:boolean)=>read(host().sql(sql,JSON.stringify(values),rows))

export class DatabaseSync {
  isOpen = true
  prepare(text:string) {
    const sql = text.replaceAll('folderOf(path)',folder)
    const all = (...values:Value[])=>ask(sql,values,true) as Row[]
    return {
      all,
      get:(...values:Value[])=>all(...values)[0],
      run:(...values:Value[])=>ask(sql,values,false) as {changes:number,lastInsertRowid:number}
    }
  }
  // No text inside these statements holds a semicolon.
  exec(text:string) {
    for (const sql of text.split(';').map(part=>part.trim())) {
      if (sql && !settled.test(sql)) ask(sql,[],/^PRAGMA/i.test(sql))
    }
  }
  function() {}
  close() {this.isOpen = false}
}
export const backup = async()=>{throw Error('Unavailable')}
