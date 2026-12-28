import { FileArchive, FolderPlus, Puzzle } from 'lucide-react'
import { tr } from '../language/translate.mjs'

type Props = {busy:boolean,choose:(kind:'zip'|'folder')=>void}
export function InstallBar({busy,choose}:Props) {
  return <div className="extTop">
    <Puzzle size={21}/><strong>{tr('Extensii')}</strong>
    <button disabled={busy} onClick={()=>choose('zip')}><FileArchive size={16}/>{tr('Instalează din ZIP')}</button>
    <button disabled={busy} onClick={()=>choose('folder')}><FolderPlus size={16}/>{tr('Instalează din director')}</button>
  </div>
}
