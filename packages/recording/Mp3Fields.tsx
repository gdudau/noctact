import { useEffect, useState } from 'react'
import { tr } from '../language/translate.mjs'
import { modes, mp3Rate, mp3Rates, mp3Weight, qualities, readMp3, type Mp3 } from './mp3'

export function Mp3Fields({mp3,change,mix}:{mp3:Mp3,change:(mp3:Mp3)=>void,mix:number}) {
  const [ready,tell] = useState(true)
  useEffect(()=>{window.deckforge?.recording.mp3().then(tell,()=>tell(false))},[])
  const plain = window.deckforge?.recording.plain
  const mode = modes.find(({id})=>id===mp3.mode)!
  const set = (patch:Partial<Mp3>)=>change(readMp3({...mp3,...patch}))
  return <>
    {!ready && <p role="alert">{tr('Pentru MP3 este nevoie de FFmpeg cu libmp3lame, disponibil în PATH.')}</p>}
    <label>
      <span>{tr('Mod de compresie')}<small>{tr(mode.hint)}</small></span>
      <select value={mp3.mode} onChange={e=>set({mode:e.target.value})}>
        {modes.filter(({id})=>!plain || id!=='abr').map(({id,name})=><option key={id} value={id}>{tr(name)}</option>)}
      </select>
    </label>
    {mp3.mode==='vbr' ? <label>
      <span>{tr('Calitate')}<small>{tr('V0 este cea mai bună. Rata medie depinde de muzică.')}</small></span>
      <select value={mp3.quality} onChange={e=>set({quality:+e.target.value})}>
        {qualities.map(({id,rate})=><option key={id} value={id}>{'V'+id+' · ~'+rate+' kbps'}</option>)}
      </select>
    </label> : <label>
      <span>{tr('Rată de biți')}<small>{tr('320 kbps este maximul formatului. Sub 192 kbps pierderile se pot auzi.')}</small></span>
      <select value={mp3.bitrate} onChange={e=>set({bitrate:+e.target.value})}>
        {mode.bitrates.map(rate=><option key={rate} value={rate}>{rate+' kbps'}</option>)}
      </select>
    </label>}
    <label>
      <span>{tr('Frecvență de eșantionare')}<small>{tr('MP3 acceptă cel mult 48000 Hz.')}</small></span>
      <select value={mp3.rate} onChange={e=>set({rate:+e.target.value})}>
        <option value={0}>{tr('Ca mixul ({rate} Hz)',{rate:mp3Rate(mix)})}</option>
        {mp3Rates.map(rate=><option key={rate} value={rate}>{rate+' Hz'}</option>)}
      </select>
    </label>
    {!plain && <label>
      <span>{tr('Joint stereo')}<small>{tr('Folosește mai bine biții când canalele seamănă. Fără el, stânga și dreapta se codează separat.')}</small></span>
      <input type="checkbox" checked={mp3.joint} onChange={e=>set({joint:e.target.checked})}/>
    </label>}
    <p>{tr('Circa {size} MB pe oră, fără limită de durată.',{size:mp3Weight(mp3)})}</p>
  </>
}
