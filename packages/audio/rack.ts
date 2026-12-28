import { processor } from './processors.ts'
import type { Effect } from './fxSettings.ts'

export function createRack(ctx:AudioContext,input:AudioNode,output:AudioNode) {
  const dry = ctx.createGain()
  input.connect(dry).connect(output)
  function branch(kind:Effect,value:number) {
    const fx = processor(ctx,kind)
    fx.control.value = value
    const wet = ctx.createGain()
    wet.gain.value = 0
    input.connect(fx.input)
    fx.output.connect(wet).connect(output)
    function dispose() {
      input.disconnect(fx.input)
      wet.disconnect()
      fx.dispose()
    }
    return {kind,amount:0,control:fx.control,wet:wet.gain,dispose}
  }
  const fading = new Map<number,()=>void>()
  const active = new Map<Effect,ReturnType<typeof branch>>()
  function smooth(param:AudioParam,value:number) {
    param.setTargetAtTime(value,ctx.currentTime,.008)
  }
  function retire(kind:Effect) {
    const old = active.get(kind)
    if (!old) return
    active.delete(kind)
    smooth(old.wet,0)
    const timer = setTimeout(()=>{
      fading.delete(timer)
      old.dispose()
    },80)
    fading.set(timer,old.dispose)
  }
  function apply(kind:Effect,enabled:boolean,mix:number,value:number) {
    const amount = enabled ? Math.max(0,Math.min(100,mix))/100 : 0
    if (!amount) retire(kind)
    else {
      const current = active.get(kind) ?? branch(kind,value)
      active.set(kind,current)
      current.amount = amount
      smooth(current.control,value)
    }
    const total = [...active.values()].reduce((sum,item)=>sum+item.amount,0)
    for (const item of active.values()) smooth(item.wet,item.amount/Math.max(1,total))
    smooth(dry.gain,Math.max(0,1-total))
  }
  function clear() {
    for (const [timer,dispose] of fading) {
      clearTimeout(timer)
      dispose()
    }
    fading.clear()
    for (const item of active.values()) item.dispose()
    active.clear()
    dry.gain.cancelScheduledValues(ctx.currentTime)
    dry.gain.value = 1
  }
  return {apply,clear}
}
