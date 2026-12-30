import type { AudioFile } from '../sources/local'
import { remoteAddress } from '../sources/device'
import { ask, host } from './host.ts'

type Bridge = NonNullable<Window['deckforge']>
const largest = 64*1024*1024

// The accounts live in a second page, which is never shown. This one only asks, so it never receives a token.
export function createAccounts() {
  const listeners = new Set<()=>void>()
  const send = (channel:string,...args:unknown[])=>ask(id=>host().connect(id,channel,JSON.stringify(args))) as Promise<any>
  const connections:NonNullable<Bridge['connections']> = {
    list:()=>send('list'),
    add:provider=>send('add',provider),
    remove:id=>send('remove',id),
    call:(...args)=>send('call',...args),
    onChange(listener) {
      listeners.add(listener)
      return ()=>{listeners.delete(listener)}
    }
  }
  return {connections,
    // The messages of the accounts follow the language of the interface.
    language:(id:string)=>void send('language',id).catch(()=>{}),
    changed:()=>listeners.forEach(tell=>tell())}
}

// The sound of a track from a server, for its analysis. The native side downloads it once, also for the player.
export function remoteFile(track:string,signal:AbortSignal):AudioFile {
  const at = track.indexOf(':')
  return {size:0,async arrayBuffer() {
    const response = await fetch(remoteAddress(track.slice(0,at),track.slice(at+1)),{signal})
    const data = await response.blob()
    if (!response.ok || data.size>largest) throw Error()
    return data.arrayBuffer()
  }}
}
