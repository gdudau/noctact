import { useState } from 'react'
import type { Extension } from '../extension-sdk'
import { connections } from '../connections/connections'
import type { Session } from '../connections/store'
import { plural, tr } from '../language/translate.mjs'

const list = (hosts:string[])=>hosts.map(host=>host.startsWith('*.') ? tr('orice adresă {domain}',{domain:host.slice(2)}) : host).join(', ')

export function SourceCard({item,accounts,busy,open,change}:{item:Extension,accounts:Session[],busy:boolean,
  open:(page:string)=>void,change:(action:'enable'|'disable'|'remove')=>void}) {
  const [ask,confirm] = useState(false)
  const [error,warn] = useState('')
  const {name,source} = item
  if (!source) return null
  const online = accounts.filter(({connected})=>connected).length
  function leave(action:'disable'|'remove') {
    confirm(false)
    if (!connections.vacate(source!.provider)) return warn(tr('Pune pe pauză piesele {name} înainte de oprire.',{name}))
    warn('')
    change(action)
  }
  return <article>
    <div className="extTitle">
      <strong>{name}</strong><small>v{item.version}</small>{item.bundled && <small>{tr('Inclusă')}</small>}
      <b className={item.enabled?'enabled':''}>{!item.enabled?tr('Dezactivată'):!online?tr('Neconectată'):
        plural(online,'Un server conectat','{count} servere conectate','{count} de servere conectate')}</b>
    </div>
    <p>{item.description}</p>
    <div className="extGrants">
      <strong>{tr('Acces solicitat')}</strong>
      {source.login.server!=='none' && <div>{tr('Contactează serverele pe care le adaugi tu')}</div>}
      {!!source.hosts.length && <div>{tr('Contactează: {hosts}',{hosts:list(source.hosts)})}</div>}
      {!!source.open.length && <div>{tr('Deschide în browser, la conectare: {open}',{open:list(source.open)})}</div>}
      <div>{tr('Vede răspunsurile serverului, cum ar fi titlurile. Parola și tokenurile rămân în NOCTACT')}</div>
    </div>
    {error && <div role="alert">{error}</div>}
    <div className="extActions">
      {item.enabled && <button onClick={()=>open(name)}>{online?tr('Servere'):tr('Conectează un server')}</button>}
      <button disabled={busy} className={item.enabled?'':'approve'} onClick={()=>item.enabled?leave('disable'):change('enable')}>
        {item.enabled?tr('Dezactivează'):tr('Permite și activează')}</button>
      {!item.bundled && (ask ? <>
        <button disabled={busy} onClick={()=>leave('remove')}>{tr('Confirmă dezinstalarea și ștergerea conturilor')}</button>
        <button onClick={()=>confirm(false)}>{tr('Anulează')}</button>
      </> : <button disabled={busy} onClick={()=>confirm(true)}>{tr('Dezinstalează')}</button>)}
    </div>
  </article>
}
