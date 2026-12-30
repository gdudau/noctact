// The one function of node:url that the playlists use.
export function fileURLToPath(text:string) {
  const {protocol,pathname} = new URL(text)
  if (protocol!=='file:') throw Error('ENOENT')
  return decodeURIComponent(pathname)
}
export default {fileURLToPath}
