import type { useOptions } from './options'
import { languages } from '../language/dictionaries.mjs'
import { useThemeList } from '../theme/useThemes'
import { onDevice } from '../sources/device'
import { tr } from '../language/translate.mjs'

export function Preferences({options,change,failed}:ReturnType<typeof useOptions>) {
  const themes = useThemeList()
  return <div className="preferences">
    <h3>{tr('Aspect')}</h3>
    <label>
      <span>{tr('Limba interfeței')}<small>{tr('Se schimbă imediat, fără să oprească muzica. Alte limbi se instalează din Extensii.')}</small></span>
      <select value={options.language} onChange={e=>change({language:e.target.value})}>
        {languages().map(({id,name})=><option key={id} value={id} lang={id}>{name}</option>)}
      </select>
    </label>
    <label>
      <span>{tr('Tema interfeței')}<small>{tr('Se schimbă imediat. Temele proprii se instalează din Extensii.')}</small></span>
      <select value={themes.some(({id})=>id===options.theme) ? options.theme : 'dark'} onChange={e=>change({theme:e.target.value})}>
        {themes.map(({id,name,own})=><option key={id} value={id}>{own ? tr(name) : name}</option>)}
      </select>
    </label>
    <label>
      <span>{tr('Forme de undă colorate după frecvențe')}<small>{tr('Roșu pentru bas, verde pentru medii, albastru pentru înalte. Formele suprapuse păstrează culoarea deck-ului.')}</small></span>
      <input type="checkbox" checked={options.coloured} onChange={e=>change({coloured:e.target.checked})}/>
    </label>
    <h3>{tr('Mixaj')}</h3>
    <label>
      <span>{tr('Pasul crossfaderului')}<small>{tr('De la centru la capăt sunt 100 de unități. Ține tasta apăsată pentru deplasare continuă.')}</small></span>
      <select value={options.step} onChange={e=>change({step:+e.target.value})}>
        {[1,2,5,10,20].map(n=><option key={n} value={n}>{n}</option>)}
      </select>
    </label>
    <label>
      <span>{tr('Protejează deck-ul în redare')}<small>{tr('Blochează încărcarea din listă, din tastatură și prin glisare peste piesa care se aude.')}</small></span>
      <input type="checkbox" checked={options.protect} onChange={e=>change({protect:e.target.checked})}/>
    </label>
    <label>
      <span>{tr('Egalizează volumul pieselor')}<small>{tr('Setează GAIN la încărcare, după intensitatea măsurată. Valoarea se poate corecta din mixer.')}</small></span>
      <input type="checkbox" checked={options.autoGain} onChange={e=>change({autoGain:e.target.checked})}/>
    </label>
    <label>
      <span>{tr('Restaurează sesiunea la pornire')}<small>{tr('Aduce înapoi deck-urile, Sidelist și volumele. Samplerele revin mereu. Piesele rămân în pauză.')}</small></span>
      <input type="checkbox" checked={options.restore} onChange={e=>change({restore:e.target.checked})}/>
    </label>
    <h3>{tr('Bibliotecă')}</h3>
    <label>
      <span>{tr('Rânduri compacte')}<small>{tr('Afișează mai multe piese în aceeași fereastră.')}</small></span>
      <input type="checkbox" checked={options.compact} onChange={e=>change({compact:e.target.checked})}/>
    </label>
    {globalThis.window?.deckforge && !onDevice() && <label>
      <span>{tr('Analizează muzica în fundal')}<small>{tr('Caută BPM-ul, tonalitatea și energia fiecărei piese, pe acest calculator. O bibliotecă mare cere câteva ore. Se poate opri oricând și continuă de unde a rămas.')}</small></span>
      <input type="checkbox" checked={options.listen} onChange={e=>change({listen:e.target.checked})}/>
    </label>}
    {globalThis.window?.deckforge && !onDevice() && <label>
      <span>{tr('Caută pe internet copertele lipsă')}<small>{tr('Trimite către Deezer artistul, albumul și titlul pieselor fără copertă care apar pe ecran. Copertele găsite se păstrează pe acest calculator.')}</small></span>
      <input type="checkbox" checked={options.covers} onChange={e=>change({covers:e.target.checked})}/>
    </label>}
    {failed ? <p role="alert">{tr('Opțiunile se aplică doar în această sesiune. Salvarea locală a eșuat.')}</p> :
      <p>{tr('Modificările se salvează automat pe acest dispozitiv.')}</p>}
  </div>
}
