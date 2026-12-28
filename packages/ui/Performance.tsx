import type { Wave } from './useWave'
import type { Tuning } from './Tempo'
import type { useSync } from './useSync'
import { raised } from '../audio/range'
import { tr } from '../language/translate.mjs'

export function Performance({id,sync,beat,other,rate,tuning,scratching,octave,hint}:{
  id:string,sync:ReturnType<typeof useSync>,beat:Wave['beat'],other:Wave['beat'],rate:number,tuning:Tuning,scratching:boolean,
  octave:(factor:number)=>void,hint:(text:string,action:string)=>string
}) {
  const {lock} = tuning
  const lacking = [!beat && id,!other && (id==='A' ? 'B' : 'A')].filter(Boolean).sort().join(', ')
  const about = sync.on ? tr('SYNC este pornit: {id} urmează tempoul și bătăile celuilalt deck. Apasă ca să îl oprești.',{id}) :
    lacking ? tr('SYNC are nevoie de BPM pe ambele deck-uri. Lipsește pe: {decks}.',{decks:lacking}) :
    tr('Urmează tempoul și bătăile celuilalt deck')
  return <div className="performance">
    <button disabled={!sync.on && !!lacking} aria-label={tr('SYNC pe {id}',{id})} aria-pressed={sync.on} onClick={sync.toggle}
      title={hint(about,'sync')}>{tr('SYNC')}</button>
    {([['÷2',.5],['×2',2]] as const).map(([text,factor])=>
      <button key={text} className="octave" aria-label={factor<1?tr('Înjumătățește BPM-ul pe {id}',{id}):tr('Dublează BPM-ul pe {id}',{id})}
        title={factor<1?tr('Înjumătățește BPM-ul detectat. Alegerea se păstrează pentru această piesă.'):
          tr('Dublează BPM-ul detectat. Alegerea se păstrează pentru această piesă.')}
        disabled={!beat || beat.bpm*factor<40 || beat.bpm*factor>260}
        onClick={()=>octave(factor)}>{text}</button>)}
    <button className="octave" aria-label={tr('Key lock pe {id}',{id})} aria-pressed={lock} onClick={()=>tuning.setLock(!lock)}
      title={hint(lock ? tr('Key lock pornit: tonalitatea rămâne aceeași la orice tempo.') :
        tr('Key lock oprit: tonalitatea urmează tempoul, ca la vinil. Acum: {shift} semitonuri.',{shift:(raised(rate)>0?'+':'')+raised(rate).toFixed(1)}),'lock')}>KEY</button>
    <button aria-label={tr('Scratch pe {id}',{id})} aria-pressed={scratching} onClick={()=>tuning.setScratch(!scratching)}
      title={scratching ? tr('Scratch pornit: auzi piesa când rotești platanul.') : tr('Scratch oprit: platanul mută piesa fără sunet.')}>SCRATCH</button>
  </div>
}
