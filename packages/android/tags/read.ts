import { id3 } from './id3.ts'
import { mp4 } from './mp4.ts'
import { flac, ogg } from './vorbis.ts'
import { buffered, letters, little, type Read, type Tags } from './text.ts'

// The texts that Android does not offer: what other programs wrote about tempo and key. The kind of the file
// is taken from its content, because names can be wrong.
export async function readTags(file:Read,size:number):Promise<Tags> {
  const read = buffered(file), tags:Tags = {}
  const start = await id3(read,0,tags)
  const head = await read(start,12)
  if (letters(head,0,4)==='fLaC') await flac(read,start,tags)
  else if (letters(head,0,4)==='OggS') await ogg(read,tags)
  else if (letters(head,4,4)==='ftyp') await mp4(read,size,tags)
  else if (letters(head,0,4)==='RIFF') for (let at=start+12;at+8<=size;) {
    const chunk = await read(at,8)
    if (chunk.length<8) break
    if (letters(chunk,0,4).toLowerCase()==='id3 ') await id3(read,at+8,tags)
    // The pieces begin at even places.
    const length = little(chunk,4)
    at += 8+length+length%2
  }
  return tags
}
