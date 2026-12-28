import { Pause, Play, Repeat, Square } from 'lucide-react'
import { Tempo, type Tuning } from './Tempo'
import { tr } from '../language/translate.mjs'

export function Transport({id,ready,playing,marked,repeat,rate,pace,tuning,toggle,stop,cue,repeatTrack,hint}:{
  id:string,ready:boolean,playing:boolean,marked:boolean,repeat:boolean,rate:number,pace:(rate:number)=>void,tuning:Tuning,
  toggle:()=>void,stop:()=>void,cue:(erase:boolean)=>void,repeatTrack:()=>void,hint:(text:string,action:string)=>string
}) {
  return <div className="transport">
    <fieldset disabled={!ready}>
      <button className="play" data-playing={playing} aria-label={(playing?tr('Pauză'):tr('Redă'))+' '+id}
          title={hint(playing?tr('Pauză'):tr('Redă'),'play')} onClick={toggle}>
        {playing ? <Pause size={18} fill="currentColor"/> : <Play size={18} fill="currentColor"/>}
      </button>
      <button aria-label={tr('Stop {id}',{id})} title={hint(tr('Stop'),'stop')} onClick={stop}>
        <Square size={16} fill="currentColor"/>
      </button>
      <button aria-label={tr('CUE pe {id}',{id})} aria-pressed={marked} title={hint(tr('În redare sare la reper. Pe pauză pune reperul aici. Shift + clic pentru ștergere.'),'cue')}
        onClick={e=>cue(e.shiftKey)}>{tr('CUE')}</button>
      <button aria-label={tr('Repetă piesa {id}',{id})} title={tr('Repetă piesa')} aria-pressed={repeat}
        onClick={repeatTrack}><Repeat size={19}/></button>
    </fieldset>
    <Tempo {...{id,rate,pace,tuning}}/>
  </div>
}
