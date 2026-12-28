import { useState } from 'react'
import { FileDown } from 'lucide-react'
import type { Extension, ExtensionBridge } from '../extension-sdk'
import { tr } from '../language/translate.mjs'

type Props = {
  items:Extension[],api:ExtensionBridge,busy:boolean,language:string,choose:(language:string)=>void
  perform:(task:()=>Promise<Extension[]|void>)=>Promise<void>
}

// Language packs have no permissions and no process, so installing one is enough to use it.
export function Languages({items,api,busy,perform,language,choose}:Props) {
  const [remove,confirm] = useState('')
  const [folder,note] = useState('')
  const save = (id?:string)=>void perform(async()=>{
    note('')
    note(await api.template(id)??'')
  })
  return <>
    <h4>{tr('Limbi')}{' '}<small>{items.length}</small></h4>
    <p>{tr('Româna și engleza sunt incluse. Un pachet de limbă conține doar texte, dar traduce și descrierile permisiunilor. Instalează-l doar dintr-o sursă de încredere.')}</p>
    {items.map(({id,name,version,description,language:about})=>{
      if (!about) return null
      const {code,done,total,unknown} = about
      const used = language===code
      return <article key={id}>
        <div className="extTitle">
          <strong lang={code}>{name}</strong><small>v{version}</small>
          <b className={used?'enabled':''}>{used?tr('Folosită acum'):tr('Instalată')}</b>
        </div>
        <p>{description}</p>
        <div className="extGrants">
          <div>{tr('Tradus {percent}% · {done} din {total}',{percent:Math.floor(done/total*100),done,total})}</div>
          {done<total && <div>{tr('Textele netraduse apar în română')}</div>}
          {!!unknown && <div>{tr('Texte necunoscute în această versiune, ignorate: {count}',{count:unknown})}</div>}
        </div>
        <div className="extActions">
          {!used && <button className="approve" disabled={busy} onClick={()=>choose(code)}>{tr('Folosește limba')}</button>}
          <button disabled={busy} onClick={()=>save(id)}>{tr('Exportă pentru completare')}</button>
          {remove===id ? <>
            <button disabled={busy} onClick={()=>{confirm('');void perform(()=>api.change(id,'remove'))}}>{tr('Confirmă dezinstalarea')}</button>
            <button onClick={()=>confirm('')}>{tr('Anulează')}</button>
          </> : <button disabled={busy} onClick={()=>confirm(id)}>{tr('Dezinstalează')}</button>}
        </div>
      </article>
    })}
    <div className="extActions">
      <button disabled={busy} onClick={()=>save()}><FileDown size={16}/>{tr('Model pentru traducători')}</button>
    </div>
    <div role="status">{folder && <p>{tr('Fișierele de tradus sunt în {folder}',{folder})}</p>}</div>
  </>
}
