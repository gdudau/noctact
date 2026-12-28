import { Blend } from 'lucide-react'
import { named } from '../audio/harmony.mjs'
import { tr } from '../language/translate.mjs'

// Shows only the tracks that mix in key with one of the decks. It follows the deck when another track is loaded.
export function Harmony({side,choose,keys}:{side:number|null,choose:(side:number|null)=>void,keys:(string|null|undefined)[]}) {
  return <div className="harmony" role="group" aria-label={tr('Piese compatibile după tonalitate')}>
    <Blend size={15} aria-hidden/>
    {['A','B'].map((deck,i)=><button key={deck} aria-pressed={side===i} disabled={side!==i && !named(keys[i])}
      title={named(keys[i]) ? tr('Arată doar piesele compatibile cu deck {deck} · {key}',{deck,key:keys[i]}) :
        tr('Deck {deck} nu are o tonalitate cunoscută',{deck})}
      onClick={()=>choose(side===i ? null : i)}>{deck}<small>{keys[i]||'—'}</small></button>)}
  </div>
}
