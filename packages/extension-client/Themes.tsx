import { useState } from 'react'
import { FileDown } from 'lucide-react'
import type { Extension, ExtensionBridge } from '../extension-sdk'
import { tr } from '../language/translate.mjs'

type Props = {
  items:Extension[],api:ExtensionBridge,busy:boolean,theme:string,wear:(theme:string)=>void
  perform:(task:()=>Promise<Extension[]|void>)=>Promise<void>
}
const shown = 4

// Themes have only colours, so installing one is enough to use it.
export function Themes({items,api,busy,perform,theme,wear}:Props) {
  const [remove,confirm] = useState('')
  const [folder,note] = useState('')
  const save = (id:string)=>void perform(async()=>{
    note('')
    note(await api.themeTemplate(id)??'')
  })
  return <>
    <h4>{tr('Teme')}{' '}<small>{items.length}</small></h4>
    <p>{tr('O temă conține doar culori. Ca să vezi o modificare, instalează din nou directorul ei: versiunea veche este înlocuită.')}</p>
    {items.map(({id,name,version,description,theme:about})=>{
      if (!about) return null
      const used = theme===id
      return <article key={id} id={'ext-'+id}>
        <div className="extTitle">
          <strong>{name}</strong><small>v{version}</small>
          <b className={used?'enabled':''}>{used?tr('Folosită acum'):tr('Instalată')}</b>
        </div>
        <p>{description}</p>
        <div className="extGrants">
          <div>{tr('Culori proprii: {changed} din {total}. Restul vin din tema {base}.',{changed:about.changed,total:about.total,
            base:about.base==='light' ? tr('Luminoasă') : tr('Întunecată')})}</div>
          {about.weak.slice(0,shown).map(({text,back,ratio})=><div className="control" key={text+back}>
            {tr('Greu de citit: {text} pe {back}, contrast {ratio}. Minimum 4,5.',{text,back,ratio})}</div>)}
          {about.weak.length>shown && <div className="control">{tr('Alte perechi greu de citit: {count}',{count:about.weak.length-shown})}</div>}
        </div>
        <div className="extActions">
          {!used && <button className="approve" disabled={busy} onClick={()=>wear(id)}>{tr('Folosește tema')}</button>}
          <button disabled={busy} onClick={()=>save(id)}>{tr('Exportă tema')}</button>
          {remove===id ? <>
            <button disabled={busy} onClick={()=>{confirm('');void perform(()=>api.change(id,'remove'))}}>{tr('Confirmă dezinstalarea')}</button>
            <button onClick={()=>confirm('')}>{tr('Anulează')}</button>
          </> : <button disabled={busy} onClick={()=>confirm(id)}>{tr('Dezinstalează')}</button>}
        </div>
      </article>
    })}
    <div className="extActions">
      <button disabled={busy} onClick={()=>save('light')}><FileDown size={16}/>{tr('Model de temă luminoasă')}</button>
      <button disabled={busy} onClick={()=>save('dark')}><FileDown size={16}/>{tr('Model de temă întunecată')}</button>
    </div>
    <div role="status">{folder && <p>{tr('Fișierele temei sunt în {folder}',{folder})}</p>}</div>
  </>
}
