import { artAddress } from '../sources/device.ts'
import type { Track } from '../sources/local'

// The picture inside the file, then the one of the server, then the one from the internet.
export function pictures(track:Track,online:boolean) {
  const {id,cover,modified,art,source,missing,artist,album,name} = track
  const fields = new URLSearchParams({artist:artist??'',album:album??'',title:name})
  return [
    ...(!source && cover && !missing ? [artAddress(id,modified!)] : []),
    ...(art && !track.away ? [art] : []),
    ...(online ? ['deckmedia://web/cover?'+fields] : [])
  ]
}
