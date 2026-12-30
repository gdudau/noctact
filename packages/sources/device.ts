// The tablet application. Its music comes from Android. Folders, other programs and FFmpeg belong to the computer.
export const onDevice = ()=>!!globalThis.window?.deckforge?.device
const media = 'https://appassets.androidplatform.net/media/'
const root = ()=>onDevice() ? media : 'deckmedia://local/'
// The tracks and covers of a connection.
export const remoteAddress = (source:string,id:string)=>(onDevice() ? media+'remote/' : 'deckmedia://')+source+'/'+id
export const soundAddress = (id:string)=>root()+'audio/'+id
// A part of a track, decoded for the analysis.
export const heardAddress = (id:string)=>media+'heard/'+id
export const artAddress = (id:string,version:number)=>root()+'art/'+id+'?v='+version
