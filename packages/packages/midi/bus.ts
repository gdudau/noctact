// The meeting point between controllers and the interface. It holds no state of its own.
export type Control = {read:()=>number,write:(value:number)=>void,touch?:()=>void,min:number,max:number}
type Run = (action:string)=>void
type Turn = (steps:number)=>void

const controls = new Map<string,Control>()
const runs = new Map<string,Set<Run>>()
const turns = new Map<string,Turn>()
const holds = new Map<string,(down:boolean)=>void>()
const lights = new Map<string,boolean>()
let lamp:(id:string)=>void = ()=>{}

function own<T>(map:Map<string,T>,id:string,item:T) {
  map.set(id,item)
  return ()=>{if (map.get(id)===item) map.delete(id)}
}
export const expose = (id:string,control:Control)=>own(controls,id,control)
export const onTurn = (id:string,turn:Turn)=>own(turns,id,turn)
export const onHold = (id:string,hold:(down:boolean)=>void)=>own(holds,id,hold)
export function setLight(id:string,on:boolean) {
  if (lights.get(id)===on) return
  lights.set(id,on)
  lamp(id)
}
export function onCommand(side:string,run:Run) {
  const set = runs.get(side)??new Set()
  runs.set(side,set)
  set.add(run)
  return ()=>{set.delete(run)}
}

export const bus = {
  control:(id:string)=>controls.get(id),
  trigger(id:string) {for (const run of [...runs.get(id[0])??[]]) run(id.slice(1))},
  turn(id:string,steps:number) {turns.get(id)?.(steps)},
  hold(id:string,down:boolean) {holds.get(id)?.(down)},
  lit:(id:string)=>lights.get(id),
  onLight(run:(id:string)=>void) {lamp = run}
}
export type Bus = typeof bus
