import { createContext, useContext, useState, type ReactNode } from 'react'
import type { Track } from '../sources/local'
import { pictures } from './covers'

// Whether covers may be looked for on the internet.
export const Online = createContext(false)

function usePicture(track:Track) {
  const list = pictures(track,useContext(Online))
  const [failed,fail] = useState<string[]>([])
  const src = list.find(item=>!failed.includes(item))
  return src && {src,onError:()=>fail(old=>[...old,src])}
}

// The sign stays under the picture until the picture arrives.
export function Art({track,children}:{track:Track,children:ReactNode}) {
  const found = usePicture(track)
  return <div className="noArt">{children}{found && <img key={found.src} loading="lazy" alt="" draggable={false} {...found}/>}</div>
}
export function BigArt({track}:{track:Track}) {
  const found = usePicture(track)
  return found ? <img key={found.src} className="bigArt" alt="" {...found}/> : null
}
