export type AudioFile = Pick<File,'size'|'arrayBuffer'>
export type Track = {
  id:string, name:string, file:AudioFile, url?:string, filename?:string, modified?:number,
  format?:string,genres?:string,year?:number|null,bitrate?:number|null,
  // Missing tracks cannot be played now. For a track of a connection, away tells why.
  missing?:boolean, away?:'gone'|'offline'|'busy', noteKey?:string, analyze?:boolean,
  // The connection that offers the track. Local tracks have none.
  source?:string,
  folder?:string, bpm?:number|null, userBpm?:number|null, userOffset?:number|null, userBar?:number|null, tagBpm?:number|null,
  loudness?:number|null, peak?:number|null, musicalKey?:string|null,
  // The key was measured, not read from the tags.
  heard?:boolean|number,
  // musicalKey is the choice of the user or, without one, the automatic key.
  userKey?:string|null, autoKey?:string|null,
  // From 1 to 10. The choice of the user or, without one, the estimate.
  energy?:number|null, userEnergy?:number|null, autoEnergy?:number|null,
  // From 1 to 5 stars.
  rating?:number|null,
  // One bit for each label.
  tags?:number|null,
  // Set only when AutoMix chose the track.
  chosen?:import('../advisor/pick').Choice,
  resume?:import('../session/session').Place,
  artist?:string|null, album?:string|null, duration?:number|null, cover?:number,
  // The address of the picture that a connection offers.
  art?:string
}
export const droppedPaths = new WeakMap<File,string>()
export function supported(file:File) {
  return /\.(mp3|wav|flac|ogg|m4a|aac|opus|oga|webm)$/i.test(file.name)
}

export function importTracks(files: FileList | File[], current: Track[]) {
  const tracks = new Map(current.map(track => [track.id, track]))
  for (const file of Array.from(files)) {
    if (!supported(file)) continue
    const relative = file.webkitRelativePath || droppedPaths.get(file) || file.name
    const folder = relative.split('/').slice(0,-1).join('/')
    const id = JSON.stringify([relative, file.size, file.lastModified])
    tracks.set(id, { folder, file, id, name: file.name.replace(/\.[^.]+$/, '') })
  }
  return [...tracks.values()]
}
