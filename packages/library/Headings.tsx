import {type Field,type Order,cycle,serverOrder} from './order'
import { tr } from '../language/translate.mjs'

// For a connection, remote lists the fields that it sorts by itself.

export function Headings({order,change,hint,remote}:{
  order:Order,change:(order:Order)=>void,hint:string,remote?:string[]
}) {
  function heading(field:Field,title:string,style='',name=title) {
    const active = order?.field===field
    const page = remote && !serverOrder({field,desc:false},remote)
    const info = name+(page?' · '+tr('pagina curentă'):'')+(active?(order.desc?' · '+tr('descrescător'):' · '+tr('crescător')):'')
    return <div role="columnheader" className={style} aria-sort={active ? order.desc ? 'descending' : 'ascending' : undefined}><button className={style} title={info} aria-label={info} aria-pressed={active}
      onClick={()=>change(cycle(order,field))}>
      {title}{active?(order.desc?' ↓':' ↑'):''}
    </button></div>
  }
  return <div className="trackRow headings" role="row" aria-rowindex={1}>
    <div role="columnheader"><button className="ordinal" title={tr('Ordinea inițială')} aria-label={tr('Ordinea inițială')} onClick={()=>change(null)}>#</button></div>
    {heading('name',tr('Titlu'))}
    {heading('artist',tr('Artist'),'artist')}
    {heading('album',tr('Album'),'album')}
    {heading('rating',tr('Rating'),'rateCell')}
    {heading('bpm','BPM','tempoCell')}
    {heading('musicalKey',tr('Key'),'keyCell')}
    {heading('energy',tr('En.'),'energyCell',tr('Energie'))}
    {heading('duration',tr('Durată'),'length')}
    {heading('size',tr('Mărime'),'size')}
    <div role="columnheader" className="assign" title={tr('Încarcă piesa selectată')}>{hint}</div>
  </div>
}

export function SortMenu({order,change,remote}:{
  order:Order,change:(order:Order)=>void,remote?:string[]
}) {
  const labels:Record<Field,string> = {
    name:tr('Titlu'),artist:tr('Artist'),album:tr('Album'),bpm:'BPM',musicalKey:tr('Key'),duration:tr('Durată'),size:tr('Mărime'),rating:tr('Rating'),energy:tr('Energie')
  }
  return <select className="sortMenu" aria-label={tr('Sortare bibliotecă')}
    value={order?order.field+(order.desc?'-':'+'):''} onChange={e=>{
      const key=e.target.value
      change(key?{field:key.slice(0,-1) as Field,desc:key.endsWith('-')}:null)
    }}>
    <option value="">{tr('Sortare')}</option>
    {(Object.keys(labels) as Field[]).flatMap(field=>[false,true].map(desc=>{
      const value=field+(desc?'-':'+')
      const page = remote && !serverOrder({field,desc},remote)
      return <option key={value} value={value}>{labels[field]} {desc?'↓':'↑'}{page?' · '+tr('pagină'):''}</option>
    }))}
  </select>
}
