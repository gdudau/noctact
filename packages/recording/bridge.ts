export type Saved = {name:string,seconds:number,problem?:string}
export type RecordingBridge = {
  start(rate:number,file:import('./format').Chosen):Promise<{name?:string,problem?:string}>
  write(block:ArrayBuffer):void
  stop():Promise<Saved|null>
  // The encoder of Android has no average bitrate and always uses joint stereo.
  plain?:true
  // Whether MP3 can be written. On a computer it needs FFmpeg.
  mp3():Promise<boolean>
  open():Promise<boolean>
  // The desktop process ended the recording by itself, for example on a full disk.
  onEnd(listener:(saved:Saved)=>void):()=>void
}
