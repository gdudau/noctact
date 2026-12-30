import { plural, tr } from '../language/translate.mjs'
import { shownEnergy } from '../library/Energy'
import type { Choice } from './pick'
import './advisor.css'

const percent = (change:number)=>(change<0 ? '−' : '+')+Math.abs(change*100).toFixed(1)+'%'

// The reasons of a proposal, or of a choice made by AutoMix.
export function Why({choice:{bpm,key,energy,change,harmony=null,lift=null,rating,followed,loose},title}:{choice:Choice,title?:string}) {
  const fits = harmony===null ? tr('Tonalitate necunoscută') : harmony ? tr('Tonalitate compatibilă') : tr('Tonalitate diferită')
  return <small className="why">
    {!!bpm && <span title={tr('Cât se schimbă tempoul ei ca să se potrivească')}>{Math.round(bpm*10)/10} BPM{change===undefined ? '' : ' · '+percent(change)}</span>}
    {loose ? <span>{tr('Niciun tempo apropiat')}</span> :
      <span data-fits={harmony} title={fits} aria-label={fits+' '+(key??'')}>{key||'?'} {harmony===null ? '' : harmony ? '✓' : '✕'}</span>}
    {!!energy && <span title={title}>{tr('En.')} {shownEnergy(energy)}{lift===null || Math.abs(lift)<1 ? '' : lift>0 ? ' ↑' : ' ↓'}</span>}
    {!!rating && <span>★ {rating}</span>}
    {!!followed && <span>{plural(followed,'pusă o dată după ea','pusă de {count} ori după ea','pusă de {count} de ori după ea')}</span>}
  </small>
}
