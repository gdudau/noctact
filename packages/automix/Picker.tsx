import { shapes, type Picking } from '../advisor/pick'
import { tr, word } from '../language/translate.mjs'
import type { Playlist } from '../sources/desktop'

const names = {keep:word('Constant'),raise:word('Urcă'),wave:word('Val')}

// Lets AutoMix go on by itself after the Sidelist.
export function Picker({picking,setPicking,lists}:{picking:Picking,setPicking:(picking:Picking)=>void,lists:Playlist[]}) {
  const {on,from,shape} = picking
  // A deleted playlist means all the music, as in the choice itself.
  const known = lists.some(({id})=>id===from) ? from : 0
  return <>
    <label title={tr('Când Sidelist se golește, AutoMix alege piesa care se potrivește cel mai bine și o pune acolo. Dacă o scoți, alege alta.')}>
      {tr('Alege singur piesele')}
      <input type="checkbox" checked={on} onChange={e=>setPicking({...picking,on:e.target.checked})}/>
    </label>
    {on && <>
      <label>{tr('Alege din')}
        <select value={known} onChange={e=>setPicking({...picking,from:+e.target.value})}>
          <option value={0}>{tr('Toată muzica')}</option>
          {lists.map(({id,name})=><option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <label title={tr('Val: energia urcă, apoi coboară, în grupuri de câteva piese.')}>{tr('Energia setului')}
        <select value={shape} onChange={e=>setPicking({...picking,shape:e.target.value as Picking['shape']})}>
          {shapes.map(id=><option key={id} value={id}>{tr(names[id])}</option>)}
        </select>
      </label>
    </>}
  </>
}
