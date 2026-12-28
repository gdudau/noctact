// Commands of extensions live in their own group. The id holds the extension and its command.
export const custom = 'E'
const pattern = /^E([a-z][a-z0-9-]*\.[a-z][a-z0-9-]*)\/([a-z][a-z0-9-]*)$/
export const customId = (extension:string,command:string)=>custom+extension+'/'+command
export const isCustom = (id:string)=>id.length<=170 && pattern.test(id)
export function customParts(id:string) {
  const [,extension,command] = pattern.exec(id)??[]
  return extension ? {extension,command} : undefined
}
