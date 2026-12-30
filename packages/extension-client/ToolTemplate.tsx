import { useState } from 'react'
import { FileDown } from 'lucide-react'
import type { ExtensionBridge } from '../extension-sdk'
import { tr } from '../language/translate.mjs'

type Props = {api:ExtensionBridge,busy:boolean,perform:(task:()=>Promise<void>)=>Promise<void>}
export function ToolTemplate({api,busy,perform}:Props) {
  const [folder,note] = useState('')
  return <>
    <button disabled={busy} onClick={()=>void perform(async()=>{
      note('')
      note(await api.toolTemplate()??'')
    })}><FileDown size={14}/>{tr('Model de extensie')}</button>
    <div role="status" className="extNote">{folder && <p>{tr('Fișierele extensiei sunt în {folder}',{folder})}</p>}</div>
  </>
}
