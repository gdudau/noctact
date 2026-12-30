import { tr } from '../language/translate.mjs'
import type { Track } from '../sources/local'
import type { Upkeep } from '../ui/useUpkeep'

const steps = Array.from({length:10},(_,i)=>i+1)
export const shownEnergy = (value?:number|null)=>value ? Math.round(value) : null
export const energyTitle = ({energy,userEnergy}:Track)=>energy ?
  tr('Energie {value} din 10',{value:Math.round(energy)})+' · '+(userEnergy ? tr('aleasă de tine') : tr('estimată')) : ''

export function EnergyPicker({track,chooseEnergy}:{track:Track,chooseEnergy:Upkeep['chooseEnergy']}) {
  const auto = shownEnergy(track.autoEnergy)
  return <select aria-label={tr('Energia piesei {name}',{name:track.name})} value={track.userEnergy??''}
    onChange={e=>void chooseEnergy(track,+e.target.value||null)}>
    <option value="">{auto ? tr('Automat: {key}',{key:auto}) : tr('Automat')}</option>
    {steps.map(step=><option key={step} value={step}>{step}</option>)}
  </select>
}
