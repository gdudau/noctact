const { tr } = require('../language/translate.mjs')
const label = (s,max=80)=>typeof s==='string' && s.trim() && s.length<=max
const kinds = {
  number({min,max,step=1}) {
    if (![min,max,step].every(Number.isFinite) || min>=max || step<=0) return
    return {min,max,step}
  },
  choice({options}) {
    if (!Array.isArray(options) || options.length<2 || options.length>10 ||
      !options.every(o=>label(o?.value,40) && label(o.title)) ||
      new Set(options.map(o=>o.value)).size!==options.length) return
    return {options:options.map(({value,title})=>({value,title}))}
  },
  toggle:()=>({}),
  text:()=>({})
}

function fits(field,value) {
  if (field.type==='number') return Number.isFinite(value) && value>=field.min && value<=field.max
  if (field.type==='choice') return field.options.some(option=>option.value===value)
  if (field.type==='toggle') return typeof value==='boolean'
  return typeof value==='string' && value.length<=200
}

// Reads the settings of a manifest. Unknown fields are dropped.
function declare(list=[]) {
  if (!Array.isArray(list) || list.length>8) throw Error(tr('Setări invalide.'))
  const fields = list.map(item=>{
    const {id,type,title,value} = item??{}
    const extra = Object.hasOwn(kinds,String(type)) ? kinds[type](item) : undefined
    const field = {id,type,title,value,...extra}
    if (!extra || !label(id,40) || !/^[a-z][a-zA-Z0-9]*$/.test(id) || !label(title) || !fits(field,value))
      throw Error(tr('Setare invalidă: {id}.',{id:String(id).slice(0,40)}))
    return field
  })
  if (new Set(fields.map(f=>f.id)).size!==fields.length) throw Error(tr('Setări duplicate.'))
  return fields
}

// A saved value may no longer fit after an update of the extension.
const current = (fields,saved)=>fields.map(field=>
  Object.hasOwn(saved,field.id) && fits(field,saved[field.id]) ? {...field,value:saved[field.id]} : field)
const values = fields=>Object.fromEntries(fields.map(({id,value})=>[id,value]))
module.exports = {declare,fits,current,values}
