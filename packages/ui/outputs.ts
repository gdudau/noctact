export type Device = {id:string,label:string}
export type Setup = {main?:Device,cue?:Device,blend:number,level:number}
export type CueState = 'off'|'on'|'missing'|'same'|'error'

export const initial:Setup = {blend:0,level:.5}

function device(value:unknown):Device|undefined {
  const {id,label} = (value??{}) as Partial<Device>
  if (typeof id==='string' && id && typeof label==='string') return {id,label}
}
const share = (value:unknown,fallback:number)=>
  typeof value==='number' && value>=0 && value<=1 ? value : fallback

export function readSetup(raw:string|null):Setup {
  try {
    const data = JSON.parse(raw||'{}')
    return {main:device(data.main),cue:device(data.cue),
      blend:share(data.blend,initial.blend),level:share(data.level,initial.level)}
  } catch {return initial}
}

// Identifiers can change after the site data is cleared. A unique name still finds the device.
export function locate(wanted:Device|undefined,devices:Device[]) {
  if (!wanted) return
  const exact = devices.find(item=>item.id===wanted.id)
  if (exact) return exact
  const named = devices.filter(item=>item.label===wanted.label)
  if (named.length===1) return named[0]
}

// A missing headphone never falls back to the speakers.
export function plan({main,cue}:Setup,devices:Device[]) {
  const speakers = locate(main,devices), phones = locate(cue,devices)
  const state:CueState = !cue ? 'off' : !phones ? 'missing' : phones.id===speakers?.id ? 'same' : 'on'
  return {main:speakers?.id??'',lost:!!main && !speakers,cue:state==='on' ? phones!.id : '',state}
}
