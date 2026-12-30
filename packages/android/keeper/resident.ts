import { tr } from '../../language/translate.mjs'

type Turn = {done?:boolean,value:unknown}
type Run = {next(value?:unknown):Turn}
type Source = Record<string,(input:object)=>Run>
type Sdk = {tr(text:string,values?:Record<string,unknown>):string,source(handlers:Source):void}
export type Activate = (sdk:Sdk)=>void

// The services that come with the application. Nothing else can be installed on a tablet.
export const services = new Map<string,Activate>()
const copy = (value:unknown)=>JSON.parse(JSON.stringify(value??null))

// Takes the place of the process that runs a connection on a computer. It gets the same marks instead of secrets.
export function resident(name:string,{texts=()=>({})}:{texts?:()=>Record<string,string>}={}) {
  let source:Source|undefined
  const open = new Map<string,Run>()
  services.get(name)?.({
    tr(text,values={}) {
      const own = texts()
      return (Object.hasOwn(own,text) ? own[text] : text)
        .replace(/\{(\w+)\}/g,(all,slot)=>Object.hasOwn(values,slot) ? String(values[slot]) : all)
    },
    source(handlers) {source = handlers}
  })
  function advance(id:string,run:Run,value?:unknown) {
    const {done,value:next} = run.next(value)
    if (done) open.delete(id)
    else open.set(id,run)
    return {done:!!done,value:copy(next)}
  }
  return {
    async ask(kind:string,id:string,data?:any) {
      try {
        if (kind==='begin') return advance(id,source![data.op]({...copy(data.input),platform:'Android'}))
        if (kind==='next') return advance(id,open.get(id)!,copy(data))
        open.delete(id)
      } catch {
        open.delete(id)
        throw Error(tr('Comanda a eșuat sau a depășit limitele de execuție.'))
      }
    },
    stop:()=>open.clear()
  }
}
