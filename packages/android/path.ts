// The few functions of node:path that the library uses. Android has only one kind of path.
export const sep = '/'
export const isAbsolute = (path:string)=>path.startsWith('/')
export const basename = (path:string,end='')=>{
  const name = path.slice(path.lastIndexOf('/')+1)
  return end && name!==end && name.endsWith(end) ? name.slice(0,-end.length) : name
}
export const extname = (path:string)=>{
  const name = basename(path), dot = name.lastIndexOf('.')
  return dot>0 ? name.slice(dot) : ''
}
export const dirname = (path:string)=>path.slice(0,Math.max(0,path.lastIndexOf('/'))) || '/'
export function normalize(path:string) {
  const parts:string[] = []
  for (const part of path.split('/')) {
    if (part==='..') parts.pop()
    else if (part && part!=='.') parts.push(part)
  }
  return '/'+parts.join('/')
}
export const join = (...parts:string[])=>parts.filter(Boolean).join('/').replace(/\/{2,}/g,'/')
export const resolve = (folder:string,path:string)=>normalize(isAbsolute(path) ? path : folder+'/'+path)
export function relative(folder:string,path:string) {
  const from = normalize(folder).split('/').filter(Boolean), to = normalize(path).split('/').filter(Boolean)
  let same = 0
  while (same<from.length && from[same]===to[same]) same++
  return [...from.slice(same).map(()=>'..'),...to.slice(same)].join('/')
}
// Playlists written on Windows.
export const win32 = {
  basename:(path:string)=>path.slice(Math.max(path.lastIndexOf('/'),path.lastIndexOf('\\'))+1),
  isAbsolute:(path:string)=>/^([a-z]:)?[\\/]/i.test(path)
}
export default {sep,join,isAbsolute,basename,extname,dirname,normalize,resolve,relative,win32}
