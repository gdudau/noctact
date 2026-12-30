import type { FormEvent } from 'react'
import { ExternalLink } from 'lucide-react'
import { connections } from './connections'
import { onDevice } from '../sources/device'
import type { Step } from './model'
import type { Session } from './store'
import { tr } from '../language/translate.mjs'

// What the sign-in waits for: a page in the browser or a choice.
function Progress({id,step}:{id:string,step:Step}) {
  return <div className="connectStep">
    <p role="status">{step.message}</p>
    {step.options && <div className="connectChoices">
      {step.options.map(({value,title,detail})=><button key={value} onClick={()=>connections.answer(id,value)}>
        <strong>{title}</strong>{detail && <small>{detail}</small>}</button>)}
    </div>}
    <div className="connectActions">
      {step.page && <button onClick={()=>connections.answer(id)}><ExternalLink size={15}/>{tr('Deschide din nou pagina')}</button>}
      <button onClick={()=>connections.cancel(id)}>{tr('Anulează')}</button>
    </div>
  </div>
}

export function Login({session:s,extra}:{session:Session,extra:boolean}) {
  const {server,user,password} = s.login
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const values = new FormData(form)
    const text = (name:string)=>String(values.get(name)??'')
    await connections.login(s.id,text('server'),text('user'),text('pw'),values.has('remember'))
    const field = form.elements.namedItem('pw') as HTMLInputElement|null
    if (field) field.value=''
  }
  if (s.busy && s.step) return <Progress id={s.id} step={s.step}/>
  return <form autoComplete="off" onSubmit={submit} key={(s.server??'')+(s.user??'')}>
    {server==='optional' && !password && <p>{tr('Te conectezi în browser, pe pagina {title}. NOCTACT nu primește parola.',{title:s.title})}</p>}
    {server!=='none' && <><label>{server==='required'?tr('Server'):tr('Adresa serverului (opțional)')}
      <input name="server" type="url" required={server==='required'} defaultValue={s.auto?'':s.server}
        placeholder={server==='required'?'https://muzica.exemplu.ro':'http://192.168.1.10:32400'}/></label>
    <small>{server==='required' ?
      tr('Include calea serverului, dacă există. HTTP transmite parola necriptat. Folosește HTTPS când este disponibil.') :
      tr('Serverul se găsește singur prin cont. Scrie adresa doar dacă nu este găsit. HTTP transmite necriptat.')}</small></>}
    {user && <label>{tr('Utilizator')}<input name="user" required maxLength={128} defaultValue={s.user}/></label>}
    {password && <label>{tr('Parolă')}<input name="pw" type="password" autoComplete="off"/></label>}
    <label className="choice"><input type="checkbox" name="remember" defaultChecked/>{tr('Rămâi conectat pe acest dispozitiv')}</label>
    <small>{password && tr('Parola nu se salvează.')+' '}{onDevice() ?
      tr('Sesiunea se păstrează criptat, cu o cheie ținută de Android.') : tr('Sesiunea se păstrează criptat, cu portofelul de parole al sistemului.')}</small>
    <div className="connectActions">
      {(s.server || extra) && <button type="button" disabled={s.busy} onClick={()=>void connections.leave(s.id,true)}>
        {s.server?tr('Uită serverul'):tr('Renunță')}</button>}
      <button type="submit" disabled={s.busy}>{s.busy?tr('Conectare…'):tr('Conectează-te')}</button>
    </div>
  </form>
}
