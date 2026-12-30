import { useEffect, useState } from 'react'
import type { EventName, Extension, Permission } from '../extension-sdk'
import { Fields } from '../extension-client/Fields'
import { SourceCard } from '../extension-client/SourceCard'
import { Languages } from '../extension-client/Languages'
import { Themes } from '../extension-client/Themes'
import { InstallBar } from '../extension-client/InstallBar'
import { Group, Row } from '../extension-client/Row'
import { ToolTemplate } from '../extension-client/ToolTemplate'
import { InstallGuide } from '../extension-client/Guides'
import { useExtensions } from '../extension-client/useExtensions'
import type { Session } from '../connections/store'
import { tr, word } from '../language/translate.mjs'
import './extensions.css'

const permissions:Record<Permission,string> = {
  'library:stats':word('Totaluri pentru piese, durată, playlisturi și repere'),
  'decks:read':word('BPM și viteza de redare pe A și B'),
  'decks:track':word('Titlul, artistul, tonalitatea și starea redării pe A și B'),
  'library:read':word('Lista pieselor locale: titlu, artist, album, BPM, tonalitate și durată, fără fișiere'),
  'mixer:read':word('Poziția crossfaderului și volumele, fără a le putea schimba'),
  'tracks:offer':word('Butoane care încarcă o piesă propusă pe A, pe B sau în Sidelist, doar când le apeși'),
  'file:save':word('Butoane care salvează un fișier text, CSV sau M3U acolo unde alegi tu'),
  'mixer:control':word('Mișcă singură crossfaderul după o comandă a ta. Orice atingere îți redă controlul')
}
const events:Record<EventName,string> = {
  'deck.load':word('încărcarea unei piese'),'deck.play':word('pornirea redării'),'deck.pause':word('pauza'),
  'deck.tempo':word('schimbarea tempoului'),'mixer.change':word('mișcarea crossfaderului și a volumelor')
}

type Props = {visible:boolean,sessions:Session[],open:(page:string)=>void,language:string,choose:(language:string)=>void,theme:string,wear:(theme:string)=>void}

export function Extensions({visible,sessions,open,language,choose,theme,wear}:Props) {
  const {api,items,busy,error,perform:attempt} = useExtensions(visible)
  const [remove,confirm] = useState('')
  const [added,note] = useState<Extension>()
  // The new package is far down the page, so the page goes to it.
  useEffect(()=>{if (added) document.getElementById('ext-'+added.id)?.scrollIntoView({block:'nearest'})},[added])
  if (!api) return <p>{tr('Extensiile locale sunt disponibile în aplicația desktop Electron.')}</p>
  const tools = items.filter(({kind})=>kind==='tool')
  const sources = items.filter(({kind})=>kind==='source')
  function perform(task:()=>Promise<Extension[]|void>) {
    confirm('')
    return attempt(task)
  }
  const install = (task:()=>Promise<Extension[]>)=>void perform(async()=>{
    note(undefined)
    const before = new Set(items.map(({id})=>id)), list = await task()
    note(list.find(({id})=>!before.has(id)))
    return list
  })
  return <div className="extensions" onDragOver={e=>{if (e.dataTransfer.types.includes('Files')) e.preventDefault()}} onDrop={e=>{
    const [file] = e.dataTransfer.files
    if (!file) return
    // Otherwise the library below would look for music in it.
    e.preventDefault()
    e.stopPropagation()
    if (!busy) install(()=>api.installFile(file))
  }}>
      <InstallBar busy={busy} choose={kind=>install(()=>api.install(kind))}/>
      <p>{tr('Activează doar extensii de încredere. Fiecare rulează într-un proces separat și primește doar datele din permisiunile ei. Comenzile și rezultatele celor active apar lângă bibliotecă, în fila Extensii.')}</p>
      <InstallGuide/>
      {busy && <progress aria-label={tr('Procesare')}/>}
      {error && <div role="alert">{error}</div>}
      <div role="status">{added && <p>{tr('Ai instalat „{name}”.',{name:added.name})}</p>}</div>
      <Group title={tr('Instrumente')} count={tools.length} tools={<ToolTemplate {...{api,busy,perform}}/>}>
      {tools.map(item=><Row key={item.id} id={item.id} name={item.name} version={item.version} on={item.enabled}
        urgent={added?.id===item.id || item.enabled && !!item.problem}
        status={item.broken?tr('Deteriorată'):!item.enabled?tr('Dezactivată'):item.running?tr('Rulează în fundal'):tr('Activată')}>
        <p>{item.description}</p>
        {!item.broken && <div className="extGrants">
          <strong>{tr('Permisiuni solicitate')}</strong>
          {item.permissions.length===0 && <div>{tr('Fără acces la datele aplicației')}</div>}
          {item.permissions.map(p=><div key={p} className={p==='mixer:control'?'control':undefined}>{tr(permissions[p])}</div>)}
          {!!item.events.length && <div>{tr('Rulează în fundal și urmărește: {events}',{events:item.events.map(name=>tr(events[name])).join(', ')})}</div>}
          {item.background && !item.events.length && <div>{tr('Rămâne pornită în fundal, ca să răspundă imediat')}</div>}
        </div>}
        <div className="extActions">
          {!item.broken && <button disabled={busy} className={item.enabled?'':'approve'}
            onClick={()=>perform(()=>api.change(item.id,item.enabled?'disable':'enable'))}>
            {item.enabled?tr('Dezactivează'):tr('Permite și activează')}
          </button>}
          {!item.bundled && (remove===item.id ? <>
            <button disabled={busy} onClick={()=>perform(()=>api.change(item.id,'remove'))}>
              {tr('Confirmă dezinstalarea')}
            </button>
            <button onClick={()=>confirm('')}>{tr('Anulează')}</button>
          </> : <button disabled={busy} onClick={()=>confirm(item.id)}>{tr('Dezinstalează')}</button>)}
        </div>
        {item.enabled && item.problem && <div role="alert" className="extProblem">{item.problem}
          <button disabled={busy} onClick={()=>perform(()=>api.change(item.id,'restart'))}>{tr('Repornește')}</button></div>}
        {item.enabled && <Fields item={item} change={(key,value)=>void perform(()=>api.configure(item.id,key,value))}/>}
      </Row>)}
      </Group>
      <Group title={tr('Conexiuni')} count={sources.length}>
      {sources.map(item=><SourceCard key={item.id} item={item} busy={busy} open={open} fresh={added?.id===item.id}
        accounts={sessions.filter(({provider})=>provider===item.source?.provider)}
        change={action=>void perform(()=>api.change(item.id,action))}/>)}
      </Group>
      <Themes items={items.filter(({kind})=>kind==='theme')} {...{api,busy,perform,theme,wear}} fresh={added?.id}/>
      <Languages items={items.filter(({kind})=>kind==='language')} {...{api,busy,perform,language,choose}} fresh={added?.id}/>
  </div>
}
