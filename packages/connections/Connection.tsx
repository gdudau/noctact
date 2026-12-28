import { LogOut, RefreshCw, ChevronLeft, ChevronRight, Plus, Settings2 } from 'lucide-react'
import { connections } from './connections'
import { Login } from './Login'
import type { Session } from './store'
import type { Source } from './useCatalog'
import { tr } from '../language/translate.mjs'
import './connection.css'

function AccountCard({session:s,several}:{session:Session,several:boolean}) {
  const waiting = !s.connected && s.saved
  return <section className="account" aria-label={s.name}>
    {several && <h4>{s.name}</h4>}
    <div className="connectState" role="status">
      <b data-on={s.connected}>{s.connected?tr('Conectat'):waiting?tr('Server indisponibil'):s.busy?tr('Verific…'):tr('Neconectat')}</b>
      {(s.connected || waiting) && <span>{s.user} · {s.label ?? s.server}</span>}
    </div>
    {s.error && <div role="alert">{s.error}</div>}
    {s.notice && <p>{s.notice}</p>}
    {s.connected && <p>{s.saved?tr('NOCTACT se reconectează automat la pornire.'):
      tr('Conexiunea durează până la închiderea aplicației.')}</p>}
    {waiting && <p>{tr('Contul este salvat. NOCTACT reîncearcă automat la 30 de secunde.')}</p>}
    {s.connected || waiting ? <div className="connectActions">
      {waiting && <button className="primary" disabled={s.busy} onClick={()=>void connections.restore(s.id)}>
        <RefreshCw size={15}/>{s.busy?tr('Conectare…'):tr('Reîncearcă acum')}</button>}
      <button disabled={s.busy} onClick={()=>void connections.leave(s.id)}><LogOut size={15}/>{tr('Deconectare')}</button>
      <button disabled={s.busy} onClick={()=>void connections.leave(s.id,true)}>{tr('Uită serverul')}</button>
    </div> : <Login session={s} extra={several}/>}
  </section>
}

// One page for each service, with all its accounts.
export function ConnectionSettings({accounts,analyze,setAnalyze}:{
  accounts:Session[],analyze:boolean,setAnalyze:(on:boolean)=>void
}) {
  const {provider} = accounts[0]
  const empty = accounts.some(({connected,saved})=>!connected && !saved)
  return <div className="connection">
    {accounts.map(session=><AccountCard key={session.id} session={session} several={accounts.length>1}/>)}
    <div className="connectActions">
      <button disabled={empty} title={empty?tr('Completează întâi serverul neconectat'):undefined}
        onClick={()=>void connections.add(provider)}><Plus size={15}/>{tr('Adaugă alt server')}</button>
    </div>
    <label className="choice"><input type="checkbox" checked={analyze} onChange={e=>setAnalyze(e.target.checked)}/>
      {tr('Analizează forma de undă și BPM')}</label>
    <small>{tr('Folosește FFmpeg și un flux suplimentar pentru fiecare piesă încărcată. Fără analiză, SYNC nu este disponibil.')}</small>
  </div>
}

export function Navigation({source:s,configure}:{source:Source,configure:()=>void}) {
  return <div className="remoteActions">
    <strong title={s.session?.server}>{s.session?.name} · {s.session?.user}</strong>
    <button disabled={s.busy || !s.offset} title={tr('Pagina anterioară')}
      onClick={()=>s.page(s.offset-100)}><ChevronLeft size={15}/></button>
    <small>{s.tracks.length?s.offset+1:0}–{s.offset+s.tracks.length} / {s.total}</small>
    <button disabled={s.busy || s.offset+100>=s.total} title={tr('Pagina următoare')}
      onClick={()=>s.page(s.offset+100)}><ChevronRight size={15}/></button>
    <button disabled={s.busy} title={tr('Reîncarcă lista')} onClick={s.refresh}><RefreshCw size={15}/></button>
    <button title={tr('Setările conexiunii {name}',{name:s.session?.name})} aria-label={tr('Setările conexiunii {name}',{name:s.session?.name})}
      onClick={configure}><Settings2 size={15}/></button>
  </div>
}
