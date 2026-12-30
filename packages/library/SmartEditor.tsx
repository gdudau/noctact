import { useContext, useEffect, useRef, useState } from 'react'
import { Plus, X } from 'lucide-react'
import { camelot, named } from '../audio/harmony.mjs'
import { plural, tr } from '../language/translate.mjs'
import type { Playlist } from '../sources/desktop'
import type { Lists } from '../ui/Playlists'
import { tags } from './tags.mjs'
import { tagName, Tags } from './useTags'
import { fields, readRules } from './rules.mjs'
import { select, type Pool, type Rule, type Rules } from './smart'
import './smart.css'

type Field = keyof typeof fields
type Draft = {id:number,field:Field,op:string,value:string}
const codes = Array.from({length:12},(_,i)=>[i+1+'A',i+1+'B']).flat()
const usual:Record<Field,string> = {rating:'4',tag:'0',bpm:'120',key:'8A',duration:'5',energy:'7',plays:'1',played:'30',title:'',artist:'',album:'',folder:''}
const worded = (field:Field)=>'has' in fields[field]

const titles = ():Record<Field,string>=>({rating:tr('Rating'),tag:tr('Etichetă'),bpm:'BPM',key:tr('Tonalitate'),duration:tr('Durată (minute)'),energy:tr('Energie (1–10)'),
  plays:tr('Număr de redări'),played:tr('Ultima redare (zile)'),title:tr('Titlu'),artist:tr('Artist'),album:tr('Album'),folder:tr('Director')})
const relations = ():Record<string,string>=>({with:tr('are'),without:tr('nu are'),min:tr('cel puțin'),max:tr('cel mult'),fits:tr('compatibilă cu'),
  within:tr('în ultimele'),before:tr('nu în ultimele'),has:tr('conține'),not:tr('nu conține')})

let last = 0
const fresh = (field:Field):Draft=>({id:++last,field,op:Object.keys(fields[field])[0],value:usual[field]})
const draft = ({field,op,value}:Rule):Draft=>({id:++last,field:field as Field,op,
  value:field==='key' ? (place=>place ? place.n+(place.minor?'A':'B') : '8A')(camelot(String(value))) : String(value)})
const read = (all:boolean,items:Draft[]):Rules|undefined=>readRules({all,items:items.map(({field,op,value})=>
  ({field,op,value:worded(field) || field==='key' ? value : value.trim() ? +value.replace(',','.') : NaN}))})

export function SmartEditor({list,source,change,done,close}:{
  list?:Playlist,source:Pool,change:Lists['change'],done:(id:number)=>void,close:()=>void
}) {
  const {names:labels} = useContext(Tags)
  const dialog = useRef<HTMLDialogElement>(null)
  const [name,label] = useState(list?.name??'')
  const [all,join] = useState(list?.rules?.all??true)
  const [items,set] = useState<Draft[]>(()=>list?.rules?.items.map(draft)??[fresh('rating')])
  useEffect(()=>dialog.current!.showModal(),[])
  const edit = (id:number,patch:Partial<Draft>)=>set(old=>old.map(item=>item.id===id ? {...item,...patch} : item))
  const rules = read(all,items)
  const count = rules && select(rules,source).tracks.length
  async function save() {
    if (!rules) return
    const next = await change(list ? {action:'rules',id:list.id,name,rules} : {action:'create',name,rules})
    const id = list?.id ?? next?.find(item=>item.name===name.trim())?.id
    if (!next) return
    dialog.current?.close()
    if (id) done(id)
  }
  const names = titles(), signs = relations()
  function value({id,field,value}:Draft) {
    const props = {'aria-label':tr('Valoare'),value,onChange:(e:{target:{value:string}})=>edit(id,{value:e.target.value})}
    if (field==='key') return <select {...props}>{codes.map(code=><option key={code} value={code}>{code} · {named(code)}</option>)}</select>
    if (field==='tag') return <select {...props}>{tags.map((_,slot)=><option key={slot} value={slot}>{tagName(labels,slot)}</option>)}</select>
    if (field==='rating') return <select {...props}>{[0,1,2,3,4,5].map(step=><option key={step} value={step}>{step ? '★'.repeat(step) : tr('Fără rating')}</option>)}</select>
    return worded(field) ? <input {...props} maxLength={100} required/> : <input {...props} type="number" min={0} step="any" required/>
  }
  return <dialog className="smartEditor" ref={dialog} onClose={close} aria-label={tr('Playlist inteligent')}>
    <form onSubmit={e=>{e.preventDefault();void save()}}>
      <h2>{tr('Playlist inteligent')}</h2>
      <p>{tr('Lista se actualizează singură după reguli. De pe servere cuprinde doar piese aflate deja într-un playlist local.')}</p>
      <input aria-label={tr('Nume playlist')} placeholder={tr('Nume playlist')} required maxLength={80} value={name} onChange={e=>label(e.target.value)}/>
      <select aria-label={tr('Cum se combină regulile')} value={all ? 'all' : 'any'} onChange={e=>join(e.target.value==='all')}>
        <option value="all">{tr('Toate regulile se potrivesc')}</option>
        <option value="any">{tr('Cel puțin o regulă se potrivește')}</option>
      </select>
      <div className="rules">{items.map(item=><div className="rule" key={item.id}>
        <select aria-label={tr('Criteriu')} value={item.field} onChange={e=>{
          const next = fresh(e.target.value as Field)
          edit(item.id,{field:next.field,op:next.op,value:next.value})
        }}>{(Object.keys(fields) as Field[]).map(field=><option key={field} value={field}>{names[field]}</option>)}</select>
        <select aria-label={tr('Condiție')} value={item.op} onChange={e=>edit(item.id,{op:e.target.value})}>
          {Object.keys(fields[item.field]).map(op=><option key={op} value={op}>{signs[op]}</option>)}</select>
        {value(item)}
        <button type="button" disabled={items.length===1} title={tr('Șterge regula')} aria-label={tr('Șterge regula')}
          onClick={()=>set(items.filter(({id})=>id!==item.id))}><X size={14}/></button>
      </div>)}</div>
      <button type="button" disabled={items.length>=20} onClick={()=>set([...items,fresh('bpm')])}><Plus size={14}/>{tr('Adaugă o regulă')}</button>
      <footer><output>{count===undefined ? tr('Completează toate regulile.') :
        plural(count,'O piesă se potrivește','{count} piese se potrivesc','{count} de piese se potrivesc')}</output>
        <button type="button" onClick={()=>dialog.current?.close()}>{tr('Renunță')}</button>
        <button className="primary" type="submit" disabled={!rules || !name.trim()}>{tr('Salvează')}</button></footer>
    </form>
  </dialog>
}
