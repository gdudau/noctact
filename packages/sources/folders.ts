import type { Track } from './local'

export type Branch = {name:string,path:string,count:number,children:Map<string,Branch>}

export function folders(tracks: Track[]) {
  const roots = new Map<string,Branch>()
  for (const {folder} of tracks) {
    if (!folder) continue
    let children = roots
    let path = folder.startsWith('//') ? '//' : folder.startsWith('/') ? '/' : ''
    for (const name of folder.split('/').filter(Boolean)) {
      path += name
      if (!children.has(name)) children.set(name,{name,path,count:0,children:new Map()})
      const node = children.get(name)!
      node.count++
      children = node.children
      path += '/'
    }
  }
  return roots
}

export function inside(folder:string|undefined,selected:string) {
  return !selected || folder===selected || !!folder?.startsWith(selected+'/')
}
