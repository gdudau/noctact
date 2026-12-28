import { gains } from './curve.mjs'

type Param = Pick<AudioParam,'setTargetAtTime'|'setValueCurveAtTime'|'cancelScheduledValues'>&{
  cancelAndHoldAtTime?:(time:number)=>void
}
type Trip = {from:number,to:number,start:number,end:number}
const points = 128

// Moves the crossfader by itself. The audio clock drives the sound, so a busy interface cannot make it uneven.
export function createGlide(ctx:Pick<AudioContext,'currentTime'|'state'>,params:Param[]) {
  const watchers = new Set<()=>void>()
  let last = 0
  let trip:Trip|undefined
  const notify = ()=>watchers.forEach(run=>run())

  function read() {
    if (trip) {
      const {from,to,start,end} = trip
      const share = Math.min(1,Math.max(0,(ctx.currentTime-start)/(end-start)))
      last = from+(to-from)*share
      if (share===1) trip = undefined
    }
    return {position:last,target:trip?.to}
  }
  function place(position:number) {
    const moving = !!trip
    trip = undefined
    last = position
    gains(position).forEach((value:number,i:number)=>{
      if (moving) params[i].cancelAndHoldAtTime?.(ctx.currentTime)
      params[i].setTargetAtTime(value,ctx.currentTime,.008)
    })
    if (moving) notify()
  }
  function stop() {
    const {position,target} = read()
    if (target!==undefined) place(position)
  }
  // Starts from where the crossfader is now, also when another move is still going on.
  function start(to:number,seconds:number) {
    stop()
    const from = last
    // The audio clock stands still before the first play. Then there is nothing to hear on the way.
    if (from===to || seconds<.02 || ctx.state!=='running') {
      place(to)
      return notify()
    }
    const now = ctx.currentTime
    trip = {from,to,start:now,end:now+seconds}
    const steps = Array.from({length:points+1},(_,i)=>gains(from+(to-from)*i/points))
    params.forEach((param,side)=>{
      param.cancelScheduledValues(now)
      param.setValueCurveAtTime(new Float32Array(steps.map(pair=>pair[side])),now,seconds)
    })
    notify()
  }
  return {read,place,stop,start,watch(run:()=>void) {
    watchers.add(run)
    return ()=>{watchers.delete(run)}
  }}
}
export type Glide = ReturnType<typeof createGlide>
