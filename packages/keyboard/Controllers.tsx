import { visualRows, reserved } from './physical'
import { useState } from 'react'
import type { Playlist } from '../sources/desktop'
import { useCommands } from '../extension-client/commands'
import { groups as builtin, bind, initial, legend, pad, resolve, rows, shortcut } from './layout'
import type { useProfiles } from './useKeys'
import { tr, word } from '../language/translate.mjs'
import './keyboard.css'

export type Controls = ReturnType<typeof useProfiles> & {playlist?:Playlist,close:()=>void}
export function Controllers({profiles,save,playlist,close}:Controls) {
  const extra = useCommands()
  const groups = [...builtin,extra]
  function label(action?:string) {
    if (!action) return tr('Liberă')
    const group = groups.find(g=>g.id===action[0])
    return tr(group?.name??'')+' · '+tr(group?.items.find(([id])=>id===action.slice(1))?.[1]??word('comandă indisponibilă'))
  }
  const active = playlist?.id??0
  const [scope,setScope] = useState(active)
  const [draft,set] = useState(resolve(profiles,active))
  const [code,pick] = useState('BracketLeft')
  const [error,warn] = useState('')
  function edit(id:number) {
    setScope(id)
    set(resolve(profiles,id))
    warn('')
    pick('BracketLeft')
  }
  function commit(remove=false) {
    try {
      save(scope,remove ? undefined : draft)
      close()
    } catch { warn(tr('Salvarea locală a eșuat. Verifică spațiul disponibil.')) }
  }
  function key(k:string) {
    if (reserved[k]) return <span key={k} className={'reserved '+k} title={tr('Tastă rezervată')}>{reserved[k]}</span>
    const action = draft.keys[k]
    return <button key={k} className={k} data-side={action?.[0]} aria-pressed={code===k}
      title={legend(k)+' · '+label(action)} aria-label={legend(k)+' · '+label(action)}
      onClick={()=>pick(k)}>{legend(k,true)}<small>{action?.[0]}</small></button>
  }
  return <div className="controller" onKeyDown={e=>{
      if (e.target instanceof HTMLSelectElement || e.altKey || e.ctrlKey || e.metaKey) return
      if (rows.flat().includes(e.code) || draft.full && pad.includes(e.code)) {
        if (['Space','Enter'].includes(e.code) && e.target instanceof HTMLButtonElement) return
        e.preventDefault()
        pick(e.code)
      }
    }}>
      <div className="settingLine">
        <label>{tr('Profil')}<select value={scope} onChange={e=>edit(+e.target.value)}
          disabled={draft!==resolve(profiles,scope)}>
          <option value={0}>{tr('Personal')}</option>
          {playlist && <option value={active}>{tr('Playlist · {name}',{name:playlist.name})}</option>}
        </select></label>
        <label>{tr('Layout')}<select value={draft.full?'full':'compact'} onChange={e=>{
          set({...draft,full:e.target.value==='full'})
          if (code.startsWith('Numpad')) pick('BracketLeft')
        }}>
          <option value="full">{tr('Cu numpad')}</option><option value="compact">{tr('Compact')}</option>
        </select></label>
      </div>
      <div className="keyGuide">{tr('Alege o tastă, apoi comanda.')}
        <b className="a">A</b><b className="b">B</b><b>{tr('M · Mixer')}</b><b>{tr('L · Bibliotecă')}</b><b>{tr('S · Samplere')}</b><b>{tr('E · Extensii')}</b>
      </div>
      <div className="keyboard">
        <div className="letters">{visualRows.map(row=><div key={row[0]}>{row.map(key)}</div>)}</div>
        {draft.full && <div className="numbers">{key('NumLock')}{pad.map(key)}</div>}
      </div>
      <div className="settingLine">
        <label><kbd>{legend(code)}</kbd><select aria-label={tr('Comandă')} value={draft.keys[code]??''}
          onChange={e=>set(bind(draft,code,e.target.value))}>
          <option value="">{tr('Liberă')}</option>
          {draft.keys[code]?.startsWith(extra.id) && !extra.items.some(([id])=>extra.id+id===draft.keys[code]) &&
            <option value={draft.keys[code]}>{label(draft.keys[code])}</option>}
          {groups.filter(group=>group.items.length).map(({id:side,name,items})=><optgroup key={side} label={tr(name)}>
            {items.map(([id,text])=>{
              const bound = shortcut(draft,side+id)
              return <option key={id} value={side+id}>{side} · {tr(text)}{bound?' ('+bound+')':''}</option>
            })}
          </optgroup>)}
        </select></label>
        <button onClick={()=>set(initial)}>{tr('Valori inițiale')}</button>
      </div>
      <p>{tr('O comandă se mută pe tasta aleasă. Shift + Hot Cue șterge reperul.')}</p>
      {draft!==resolve(profiles,scope) && !!active &&
        <p>{tr('Salvează sau renunță la modificări înainte de a schimba profilul.')}{' '}<button onClick={()=>edit(scope)}>{tr('Anulează editarea')}</button></p>}
      <p>{scope ? tr('Acest profil se aplică la selectarea playlistului.') :
        tr('Profilul personal se aplică tuturor playlisturilor fără profil propriu.')}</p>
      {error && <p role="alert">{error}</p>}
      <div className="settingLine">
        {scope>0 && profiles[scope] && <button onClick={()=>commit(true)}>{tr('Revino la profilul personal')}</button>}
        <button onClick={()=>close()}>{tr('Renunță')}</button>
        <button className="saveKeys" onClick={()=>commit()}>{scope?tr('Salvează pentru playlist'):tr('Salvează profilul personal')}</button>
      </div>
  </div>
}
