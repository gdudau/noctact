import { native } from './native.ts'

export const randomUUID = ()=>crypto.randomUUID()
// The browser only hashes later, and the keys of the tracks are needed at once.
export function createHash(_kind:'sha256') {
  let text = ''
  const hash = {
    update(part:string) {
      text += part
      return hash
    },
    digest:(_form:'hex')=>native().hash(text)
  }
  return hash
}
