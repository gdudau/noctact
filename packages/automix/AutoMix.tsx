import { useSyncExternalStore } from 'react'
import { SkipForward, Square, WandSparkles } from 'lucide-react'
import { tr } from '../language/translate.mjs'
import type { Playlist } from '../sources/desktop'
import { Picker } from './Picker'
import { lengths } from './plan'
import type { Status } from './ports'
import type { AutoMix } from './useAutoMix'
import './automix.css'

export const clock = (seconds:number)=>Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')

export function line({phase,side,left=0,synced,bars}:Status) {
  const id = 'AB'[side]
  switch (phase) {
    case 'paused': return tr('Deck {id} este pe pauză. AutoMix continuă când pornește din nou.',{id})
    case 'both': return tr('Ambele deck-uri redau. AutoMix așteaptă să rămână unul singur.')
    case 'repeat': return tr('Piesa curentă se repetă. Oprește repetarea sau apasă „Treci acum”.')
    case 'empty': return tr('Sidelist este gol. Fără altă piesă, AutoMix se oprește la finalul celei curente.')
    case 'loading': return tr('Pregătesc piesa pe deck {id}…',{id})
    case 'mixing': return tr('Tranziție spre deck {id}. Atinge crossfaderul ca să preiei controlul.',{id})
    case 'ready': return bars ? tr('Trece pe {id} în {time}, pe ritm și la început de măsură.',{id,time:clock(Math.max(0,left))}) : synced ? tr('Trece pe {id} în {time}, pe ritm.',{id,time:clock(Math.max(0,left))}) :
      tr('Trece pe {id} în {time}, fără SYNC, cu tranziție scurtă.',{id,time:clock(Math.max(0,left))})
    default: return tr('Redă piesele din Sidelist una după alta și le mixează singur.')
  }
}

export function AutoMixPanel({driver,on,toggle,skip,beats,resize,swap,setSwap,picking,setPicking,lists,extensions}:AutoMix&{lists:Playlist[],extensions:()=>void}) {
  const status = useSyncExternalStore(driver.watch,driver.read)
  return <div className="automix">
    <h4>AutoMix</h4>
    <div className="automixRow">
      <button className="automixPower" aria-pressed={on} onClick={toggle}>
        {on ? <Square size={14}/> : <WandSparkles size={14}/>}{on ? tr('Oprește AutoMix') : tr('Pornește AutoMix')}
      </button>
      <button disabled={status.phase!=='ready' && status.phase!=='repeat'} onClick={skip}>
        <SkipForward size={14}/>{tr('Treci acum')}
      </button>
    </div>
    {status.next && <strong>{status.phase==='mixing' ? tr('Intră: {name}',{name:status.next}) : tr('Urmează: {name}',{name:status.next})}</strong>}
    <p>{picking.on && status.phase==='empty' ? tr('Aleg piesa următoare…') : line(status)}</p>
    {status.muted && <p role="alert">{tr('Volumul deck-ului {id} este închis. Piesa următoare nu se va auzi.',{id:'AB'[status.side]})}</p>}
    <label>{tr('Lungimea tranziției')}
      <select value={beats} onChange={e=>resize(+e.target.value)}>
        {lengths.map(count=><option key={count} value={count}>{tr('{count} bătăi',{count})}</option>)}
      </select>
    </label>
    <label title={tr('Piesa nouă intră fără bas. La mijlocul tranziției, basul trece de la o piesă la alta. Butoanele EQ rămân neschimbate.')}>
      {tr('Schimbă basul între piese')}
      <input type="checkbox" checked={swap} onChange={e=>setSwap(e.target.checked)}/>
    </label>
    <Picker {...{picking,setPicking,lists}}/>
    <small>{tr('Ordinea vine din Sidelist. O piesă pusă de tine pe deck-ul liber are prioritate.')}</small>
    <h4>Auto-Crossfader</h4>
    <p>{tr('Auto-Crossfader este disponibil ca extensie.')}{' '}<button onClick={extensions}>{tr('Deschide Extensii')}</button></p>
  </div>
}
