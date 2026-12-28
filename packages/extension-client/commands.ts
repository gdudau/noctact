import type { Extension } from '../extension-sdk'
import { custom, customId } from '../keyboard/custom'
import { useExtensions } from './useExtensions'
import { word } from '../language/translate.mjs'

export type Group = {id:string,name:string,items:string[][]}

// The commands of the enabled extensions, in the shape used by the keyboard and MIDI settings.
export function commandGroup(items:Extension[]):Group {
  return {id:custom,name:word('Extensii'),items:items.filter(item=>item.enabled).flatMap(({id,name,commands})=>
    commands.map(command=>[customId(id,command.id).slice(1),name+' · '+command.title]))}
}
export const useCommands = ()=>commandGroup(useExtensions(true).items)
