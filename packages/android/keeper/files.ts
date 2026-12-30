import { native, told } from './native.ts'

// The small part of node:fs that the saved accounts use. The names are kept in the private folder of the application.
export const readFileSync = (name:string)=>told(native().load(name))
export const writeFileSync = (name:string,text:string)=>void told(native().save(name,text))
export const renameSync = (from:string,to:string)=>void told(native().move(from,to))
export const rmSync = (name:string)=>void told(native().erase(name))
