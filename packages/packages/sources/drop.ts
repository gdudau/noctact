import { droppedPaths } from './local.ts'

export type Source = File | FileSystemEntry
export type Intake = FileList | DataTransfer

// Capture handles before the drop event loses access to DataTransfer.
export function capture(input: Intake):Source[] {
  if (!('items' in input)) return Array.from(input)
  const roots:Source[] = []
  for (const item of Array.from(input.items)) {
    if (item.kind !== 'file') continue
    const entry = item.webkitGetAsEntry?.()
    const source = entry?.isDirectory ? entry : item.getAsFile() ?? entry
    if (source) roots.push(source)
  }
  return roots.length ? roots : Array.from(input.files)
}

export async function scan(roots:Source[], progress:(count:number)=>void) {
  const files:File[] = []
  let errors = 0
  async function visit(item:Source):Promise<void> {
    if (!('isDirectory' in item)) {
      files.push(item)
      return
    }
    try {
      if (item.isDirectory) {
        const reader = (item as FileSystemDirectoryEntry).createReader()
        while (true) {
          const batch = await new Promise<FileSystemEntry[]>((ok,fail)=>reader.readEntries(ok,fail))
          if (!batch.length) break
          for (let i=0;i<batch.length;i+=16) {
            const group = batch.slice(i,i+16)
            await Promise.all(group.filter(entry=>!entry.isDirectory).map(visit))
            for (const entry of group) if (entry.isDirectory) await visit(entry)
            progress(files.length)
          }
        }
      } else {
        const file = await new Promise<File>((ok,fail)=>(item as FileSystemFileEntry).file(ok,fail))
        if (item.fullPath) droppedPaths.set(file,item.fullPath.replace(/^\//,''))
        files.push(file)
      }
    } catch {
      errors++
    }
  }
  for (let i=0;i<roots.length;i++) {
    await visit(roots[i])
    if (i%250===249) {
      progress(files.length)
      await new Promise(resolve=>setTimeout(resolve,0))
    }
  }
  return {files,errors}
}
