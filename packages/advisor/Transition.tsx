import { useSyncExternalStore } from 'react'
import { Check, X } from 'lucide-react'
import type { Engine } from '../audio/engine'
import { line } from '../automix/AutoMix'
import type { AutoMix } from '../automix/useAutoMix'
import { plural, tr } from '../language/translate.mjs'
import type { Track } from '../sources/local'
import type { Wave } from '../ui/useWave'
import { useTransition } from './useTransition'
import './transition.css'

// One row under the decks: when to start the next track, and a button that leaves it to AutoMix.
export function Transition({engine,loaded,waves,automix:{driver,on,beats,swap}}:{
  engine:Engine,loaded:(Track|undefined)[],waves:Wave[],automix:AutoMix
}) {
  const status = useSyncExternalStore(driver.watch,driver.read)
  const ready = useTransition(engine,loaded,waves,beats,on)
  if (status.once) return <div className="transition" data-side={'AB'[status.side]}>
    <span role="status">{status.phase==='paused' ? tr('Deck {id} este pe pauză. Tranziția așteaptă.',{id:'AB'[status.side]}) :
      status.phase==='both' ? tr('Ambele deck-uri redau. Tranziția așteaptă.') : line(status)}
      {status.muted && <b> {tr('Volumul deck-ului {id} este închis. Piesa următoare nu se va auzi.',{id:'AB'[status.side]})}</b>}</span>
    <button onClick={()=>driver.stop()}><X size={13}/>{tr('Renunță')}</button>
  </div>
  if (!ready) return null
  const {to,bars,start,entry,change,reason,lands} = ready, id = 'AB'[to], from = 'AB'[1-to]
  const why = [reason==='outro' ? tr('Începe odată cu ieșirea piesei de pe {from}.',{from}) :
    tr('Se termină odată cu piesa de pe {from}, care nu are o ieșire clară.',{from}),
  lands && tr('Piesa de pe {id} intră complet la sfârșitul tranziției.',{id})].filter(Boolean).join(' ')
  return <div className="transition" data-side={id}>
    <span title={why}>
      <strong>{plural(bars,'Pornește {id} peste o măsură','Pornește {id} peste {count} măsuri','Pornește {id} peste {count} de măsuri',{id})}</strong>
      <span>{plural(ready.beats,'tranziție de o bătaie','tranziție de {count} bătăi','tranziție de {count} de bătăi')}</span>
      {swap && <span>{tr('basul la mijloc')}</span>}
      <span>{(change<0 ? '−' : '+')+Math.abs(change*100).toFixed(1)}%</span>
      <small>{why}</small>
    </span>
    <button title={tr('AutoMix face doar această tranziție. Apoi deck-urile rămân ale tale.')}
      onClick={()=>driver.perform({to,id:loaded[to]!.id,from:loaded[1-to]!.id,start,entry,beats:ready.beats})}><Check size={13}/>{tr('Fă-o')}</button>
  </div>
}
