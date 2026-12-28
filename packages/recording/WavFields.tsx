import { tr } from '../language/translate.mjs'
import { formats, rates, readWav, weight, type Wav } from './format'

export function WavFields({wav,change,mix}:{wav:Wav,change:(wav:Wav)=>void,mix:number}) {
  const kind = formats.find(({id})=>id===wav.format)!
  const set = (patch:Partial<Wav>)=>change(readWav({...wav,...patch}))
  return <>
    <label>
      <span>{tr('Codare (format tag)')}<small>{tr(kind.hint)}</small></span>
      <select value={wav.format} onChange={e=>set({format:e.target.value})}>
        {formats.map(({id,name})=><option key={id} value={id}>{name}</option>)}
      </select>
    </label>
    <label>
      <span>{tr('Adâncime de biți')}<small>{tr('16 biți ajung pentru ascultare. 24 sau 32 lasă rezervă pentru prelucrare.')}</small></span>
      <select value={wav.bits} onChange={e=>set({bits:+e.target.value})}>
        {kind.bits.map(count=><option key={count} value={count}>{tr('{count} biți',{count})}</option>)}
      </select>
    </label>
    <label>
      <span>{tr('Frecvență de eșantionare')}<small>{tr('Ca mixul înseamnă fără conversie. O valoare mai mare nu adaugă detalii.')}</small></span>
      <select value={wav.rate} onChange={e=>set({rate:+e.target.value})}>
        <option value={0}>{tr('Ca mixul ({rate} Hz)',{rate:mix})}</option>
        {rates.map(rate=><option key={rate} value={rate}>{rate+' Hz'}</option>)}
      </select>
    </label>
    <p>{tr('Circa {size} MB pe oră. Un fișier WAV are cel mult 4 GB, adică aproximativ {hours} ore.',weight(wav,mix))}</p>
  </>
}
