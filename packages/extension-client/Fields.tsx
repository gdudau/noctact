import { useEffect, useState } from 'react'
import type { Extension, Setting } from '../extension-sdk'
import { tr } from '../language/translate.mjs'

type Change = (key:string,value:Setting['value'])=>void

// Typing is kept here and sent when the field is left, so the extension never sees half a number.
function Typed({field,change}:{field:Setting&{type:'number'|'text'},change:Change}) {
  const [draft,write] = useState(String(field.value))
  useEffect(()=>write(String(field.value)),[field.value])
  function commit() {
    if (field.type==='text') {
      if (draft!==field.value) change(field.id,draft)
      return
    }
    const number = Number(draft.replace(',','.'))
    const value = draft.trim() && Number.isFinite(number) ? Math.min(field.max,Math.max(field.min,number)) : field.value
    write(String(value))
    if (value!==field.value) change(field.id,value)
  }
  return <input value={draft} onChange={e=>write(e.target.value)} onBlur={commit}
    onKeyDown={e=>{if (e.key==='Enter') commit()}}
    {...(field.type==='number' ? {type:'number',min:field.min,max:field.max,step:field.step} : {type:'text',maxLength:200})}/>
}

export function Fields({item,change}:{item:Extension,change:Change}) {
  if (!item.settings.length) return null
  return <fieldset className="extFields">
    <legend>{tr('Setări')}</legend>
    {item.settings.map(field=><label key={field.id}>
      <span>{field.title}</span>
      {field.type==='toggle' ? <input type="checkbox" checked={field.value} onChange={e=>change(field.id,e.target.checked)}/> :
        field.type==='choice' ? <select value={field.value} onChange={e=>change(field.id,e.target.value)}>
          {field.options.map(({value,title})=><option key={value} value={value}>{title}</option>)}
        </select> : <Typed field={field} change={change}/>}
    </label>)}
  </fieldset>
}
