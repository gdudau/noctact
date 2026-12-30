import { useState } from 'react'
import { FolderOpen } from 'lucide-react'
import { onDevice } from '../sources/device'
import { tr } from '../language/translate.mjs'
import type { Taping } from './format'
import { Mp3Fields } from './Mp3Fields'
import { WavFields } from './WavFields'
import './record.css'

export function Recordings({taping,change,mix}:{taping:Taping,change:(taping:Taping)=>void,mix:number}) {
  const [failed,warn] = useState(false)
  const desktop = window.deckforge?.recording
  if (!desktop) return null
  const {type,wav,mp3} = taping
  return <div className="preferences">
    <h3>{tr('Înregistrări')}</h3>
    <div className="recordings">
      <span>{tr('Fișiere salvate')}<small>{tr('Butonul REC din antet salvează mixul final în Muzică/NOCTACT. Reglajele de mai jos se aplică de la următoarea înregistrare.')}</small></span>
      {!onDevice() && <button onClick={()=>desktop.open().then(done=>warn(!done),()=>warn(true))}><FolderOpen size={15}/>{tr('Deschide directorul')}</button>}
    </div>
    {failed && <p role="alert">{tr('Directorul nu a putut fi deschis.')}</p>}
    <label>
      <span>{tr('Tip de fișier')}<small>{type==='mp3' ? tr('Fișier mic, ușor de trimis. Compresia pierde din detalii.') : tr('Fără pierderi, dar fișierul este mare.')}</small></span>
      <select value={type} onChange={e=>change({...taping,type:e.target.value==='mp3' ? 'mp3' : 'wav'})}>
        <option value="wav">WAV</option>
        <option value="mp3">MP3</option>
      </select>
    </label>
    {type==='mp3' ? <Mp3Fields mp3={mp3} mix={mix} change={mp3=>change({...taping,mp3})}/> :
      <WavFields wav={wav} mix={mix} change={wav=>change({...taping,wav})}/>}
  </div>
}
