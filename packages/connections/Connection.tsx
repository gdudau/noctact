import { LogOut, RefreshCw, Plus, Settings2 } from 'lucide-react'
import { connections } from './connections'
import { Login } from './Login'
import { onDevice } from '../sources/device'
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
export function ConnectionSettings({accounts,analyze,setAnalyze,survey,setSurvey}:{
  accounts:Session[],analyze:boolean,setAnalyze:(on:boolean)=>void,survey:boolean,setSurvey:(on:boolean)=>void
}) {
  const {provider} = accounts[0]
  const empty = accounts.some(({connected,saved})=>!connected && !saved)
  return <div className="connection">
    {accounts.map(session=><AccountCard key={session.id} session={session} several={accounts.length>1}/>)}
    <div className="connectActions">
      <button disabled={empty} title={empty?tr('Completează întâi serverul neconectat'):undefined}
        onClick={()=>void connections.add(provider)}><Plus size={15}/>{tr('Adaugă alt server')}</button>
    </div>
    {!onDevice() && <><label className="choice"><input type="checkbox" checked={analyze} onChange={e=>setAnalyze(e.target.checked)}/>
      {tr('Analizează forma de undă și BPM')}</label>
    <small>{tr('Folosește FFmpeg și un flux suplimentar pentru fiecare piesă încărcată. Fără analiză, SYNC nu este disponibil.')}</small></>}
    {!!window.deckforge?.survey && <><label className="choice"><input type="checkbox" checked={survey} onChange={e=>setSurvey(e.target.checked)}/>
      {tr('Analizează catalogul în fundal')}</label>
    <small>{tr('Ascultă pe rând piesele serverelor conectate, ca filtrul de tonalitate să caute în tot catalogul. Citește o mare parte din fiecare fișier prin rețea, deci un catalog mare cere multe ore. Se poate opri oricând și continuă de unde a rămas.')}</small></>}
  </div>
}

// The rest of the list usually comes by itself. The button is for a failed page and for lists that hide tracks.
export function More({source:s}:{source:Source}) {
  if (s.done || !s.tracks.length) return null
  return <button disabled={s.busy} onClick={s.more}>
    {s.busy ? tr('Se încarcă…') : s.error ? tr('Încearcă din nou') : tr('Încarcă mai multe piese')}</button>
}

export function Navigation({source:s,configure}:{source:Source,configure:()=>void}) {
  return <div className="remoteActions">
    <strong title={s.session?.server}>{s.session?.name} · {s.session?.user}</strong>
    <small title={tr('Piese încărcate din totalul de pe server')}>{s.tracks.length} / {s.total}</small>
    <button disabled={s.busy} title={tr('Reîncarcă lista')} onClick={s.refresh}><RefreshCw size={15}/></button>
    <button title={tr('Setările conexiunii {name}',{name:s.session?.name})} aria-label={tr('Setările conexiunii {name}',{name:s.session?.name})}
      onClick={configure}><Settings2 size={15}/></button>
  </div>
}
