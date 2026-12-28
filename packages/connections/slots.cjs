const { tr } = require('../language/translate.mjs')
const most = 12

// Which accounts each service has. The first keeps the plain name, so older notes and sessions stay valid.
function slots(read,write) {
  const data = ()=>{
    const value = read()
    return value && typeof value==='object' && !Array.isArray(value) ? value : {}
  }
  const own = (provider,id)=>id===provider || id.startsWith(provider+'.n') && /^\d{1,2}$/.test(id.slice(provider.length+2))
  function list(provider) {
    const saved = data()[provider]
    const ids = Array.isArray(saved) ? saved.filter(id=>typeof id==='string' && own(provider,id)) : []
    return ids.length ? [...new Set(ids)] : [provider]
  }
  const keep = (provider,ids)=>write({...data(),[provider]:ids})
  function add(provider) {
    const ids = list(provider)
    if (ids.length>=most) throw Error(tr('Cel mult {most} servere pentru fiecare serviciu.',{most}))
    let id = provider
    for (let n=2;ids.includes(id);n++) id = provider+'.n'+n
    keep(provider,[...ids,id])
    return id
  }
  function remove(provider,id) {
    keep(provider,list(provider).filter(item=>item!==id))
  }
  function clear(provider) {
    const {[provider]:_,...rest} = data()
    write(rest)
  }
  return {list,add,remove,clear}
}
module.exports = {slots}
