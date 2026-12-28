export type Saved = {name:string,seconds:number,problem?:string}
export type RecordingBridge = {
  start(rate:number,file:import('./format').Chosen):Promise<{name?:string,problem?:string}>
  write(block:ArrayBuffer):void
  stop():Promise<Saved|null>
  // Whether FFmpeg can write MP3.
  mp3():Promise<boolean>
  open():Promise<boolean>
  // The desktop process ended the recording by itself, for example on a full disk.
  onEnd(listener:(saved:Saved)=>void):()=>void
}
