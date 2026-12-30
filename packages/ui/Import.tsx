import { useRef } from 'react'
import { FolderPlus } from 'lucide-react'
import { onDevice } from '../sources/device'
import { tr } from '../language/translate.mjs'

export type ImportProps = { add: (files: FileList) => void }

export function Import({add, deck}: ImportProps & {deck?: boolean}) {
  const picker = useRef<HTMLInputElement>(null)
  if (onDevice()) return null
  return <>
    <input hidden ref={picker} type="file" multiple={!deck} accept="audio/*,.flac,.wav,.mp3"
      onChange={e => {
        if (e.target.files?.length) add(e.target.files)
        e.target.value = ''
      }}/>
    <button className="import" onClick={() => picker.current?.click()}>
      <FolderPlus size={16}/> {deck ? tr('Încarcă') : tr('Adaugă piese')}
    </button>
  </>
}
