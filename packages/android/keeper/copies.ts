import { basename } from '../path.ts'
import { native } from './native.ts'

// The tracks from servers are downloaded and kept by Remote.java. Here they are only forgotten.
export const createCopies = (folder:string)=>({open:async()=>undefined,clear:()=>native().clear(basename(folder))})
export const erase = ()=>native().clear('')
