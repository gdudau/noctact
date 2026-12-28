const {approved,rule} = require('./network.cjs')
const { tr } = require('../language/translate.mjs')

const text = (value,max)=>typeof value==='string' ? value.slice(0,max) : ''

// What a sign-in may ask from the person: open a page, wait or choose something.
function steps({hosts,open,changed}) {
  let shown, choose
  function show(next) {
    shown = next
    changed()
  }
  function clear() {
    choose = undefined
    if (shown) show(undefined)
  }
  // Undefined when the request is not a step.
  function take(request,signal) {
    if (request?.open!==undefined) {
      const url = approved(request.open,hosts)
      if (!url) throw rule(tr('Conexiunea a cerut deschiderea unei pagini nedeclarate.'))
      open(url.href)
      show({message:text(request.message,300),page:url.href})
      return Promise.resolve(null)
    }
    if (request?.wait!==undefined) return new Promise((resolve,reject)=>{
      const abort = ()=>{
        clearTimeout(timer)
        reject(signal.reason)
      }
      const timer = setTimeout(()=>{
        signal.removeEventListener('abort',abort)
        resolve(null)
      },Math.min(10000,Math.max(250,Number(request.wait)||0)))
      signal.addEventListener('abort',abort,{once:true})
    })
    if (Array.isArray(request?.choose)) return new Promise((resolve,reject)=>{
      const options = request.choose.slice(0,50).map((item,value)=>
        ({value,title:text(item?.title,120)||tr('Fără nume'),detail:text(item?.detail,200)}))
      signal.addEventListener('abort',()=>reject(signal.reason),{once:true})
      choose = value=>{
        if (!options.some(item=>item.value===value)) return
        clear()
        resolve(value)
      }
      show({message:text(request.message,300),options})
    })
  }
  function answer(value) {
    if (choose) choose(value)
    else if (shown?.page) open(shown.page)
  }
  // The address of the page stays in the main process.
  const view = ()=>shown && {message:shown.message,page:!!shown.page,options:shown.options}
  return {take,answer,clear,view}
}
module.exports = {steps}
