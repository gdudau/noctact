import { createContext, useContext } from 'react'
import type { Track } from '../sources/local'
import { tr } from '../language/translate.mjs'

// Which decks refuse a new track, because they are playing and protected.
export const Held = createContext<readonly boolean[]>([false,false])

// A held button is marked but still answers, so the press explains the refusal on the deck.
export function LoadButtons({track,load,loaded='',tab}:{
  track:Track,load:(index:number,track:Track)=>void,loaded?:string,tab?:number
}) {
  const held = useContext(Held)
  return <>{['A','B'].map((side,i)=><button key={side} tabIndex={tab} className={side.toLowerCase()}
    data-current={loaded.includes(side)} data-held={held[i]} aria-disabled={held[i] || undefined} disabled={!!track.away}
    aria-label={tr('Încarcă {name} pe {side}',{name:track.name,side})}
    title={held[i] ? tr('Deck {side} redă o piesă. Pune pauză înainte de încărcare.',{side}) : tr('Încarcă pe deck {side}',{side})}
    onClick={()=>load(i,track)}>{side}</button>)}</>
}
