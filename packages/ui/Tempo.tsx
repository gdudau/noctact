import { following, percent, reach } from '../audio/range'
import { tr } from '../language/translate.mjs'

// Kept for each deck, like the switches next to the slider of a real player.
export type Tuning = {scratch:boolean,setScratch:(scratch:boolean)=>void,slip:boolean,setSlip:(slip:boolean)=>void,lock:boolean,range:number,setLock:(lock:boolean)=>void,setRange:(range:number)=>void}

export function Tempo({id,rate,pace,tuning}:{id:string,rate:number,pace:(rate:number)=>void,tuning:Tuning}) {
  const shown = reach(tuning.range,rate)
  const fine = shown<=10
  return <div className="tempo">
    <button onClick={()=>tuning.setRange(following(shown,rate))}
      aria-label={tr('Intervalul de tempo pe {id}: ±{range}%',{id,range:shown})}
      title={tr('Intervalul glisorului de tempo. Schimbarea lui nu modifică tempoul curent.')}>±{shown}%</button>
    <input type="range" aria-label={tr('Tempo pe {id}',{id})} title={tr('Dublu clic revine la tempoul original')}
      min={1-shown/100} max={1+shown/100} step={fine ? .0005 : .001} value={rate}
      onChange={e=>pace(+e.target.value)}
      onDoubleClick={()=>pace(1)}/>
    <output>{percent(rate,fine ? 2 : 1)}</output>
  </div>
}
