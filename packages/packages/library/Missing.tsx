import { useState } from 'react'
import type { Track } from '../sources/local'
import type { Upkeep } from '../ui/useUpkeep'
import { plural, tr } from '../language/translate.mjs'

export function Missing({tracks,upkeep}:{tracks:Track[],upkeep:Upkeep}) {
  const [sure,ask] = useState(false)
  return <div className="missingBar">
    {sure ? <>
      <strong>{plural(tracks.length,'Elimini piesa lipsă din bibliotecă?',
        'Elimini {count} piese lipsă din bibliotecă?','Elimini {count} de piese lipsă din bibliotecă?')}</strong>
      <small>{tr('Se pierd și reperele lor. Dacă sunt pe un disc deconectat, conectează-l în schimb.')}</small>
      <button className="danger" onClick={()=>{ask(false);void upkeep.remove(tracks)}}>{tr('Elimină')}</button>
      <button onClick={()=>ask(false)}>{tr('Renunță')}</button>
    </> : <>
      <small>{tr('Localizează o piesă din meniul ei, iar cele mutate împreună cu ea se regăsesc automat.')}</small>
      <button disabled={!tracks.length} onClick={()=>ask(true)}>{tr('Elimină toate')}</button>
    </>}
  </div>
}
