type Param = Pick<AudioParam,'setValueAtTime'|'setTargetAtTime'|'cancelScheduledValues'>&{
  cancelAndHoldAtTime?:(time:number)=>void
}
// Its own filter per channel, so the EQ dials of the user never move.
export const shelf = {type:'lowshelf',frequency:150} as const
const cut = -30
const pace = .012
// The change is complete when the beat arrives, so its kick is whole.
const early = .045

export function createBass(ctx:Pick<AudioContext,'currentTime'>,params:Param[]) {
  return {
    // For a channel that is still silent.
    hush(index:number) {
      params[index].cancelScheduledValues(ctx.currentTime)
      params[index].setValueAtTime(cut,ctx.currentTime)
    },
    swap(from:number,to:number,delay:number) {
      const at = ctx.currentTime+Math.max(0,delay-early)
      params[from].setTargetAtTime(cut,at,pace)
      params[to].setTargetAtTime(0,at,pace)
    },
    // Both tracks get their bass back, also when the swap is still waiting.
    restore() {
      for (const param of params) {
        if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(ctx.currentTime)
        else param.cancelScheduledValues(ctx.currentTime)
        param.setTargetAtTime(0,ctx.currentTime,.1)
      }
    }
  }
}
export type Bass = ReturnType<typeof createBass>
