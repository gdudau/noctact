// Repeats a short piece of the sound while the track goes on silently underneath, so letting go
// returns to the place where the track would have been. The repetition comes from a delay line fed
// by the deck itself: it needs no seek and no decoded file, and it works for remote tracks too.
const longest = 6
const shortest = .008
// Time for the gains to change places without a click.
const slope = .0015
const settled = .012
// Chromium returns the sound of a loop one block late. The line is shorter by that much, and the way
// out is longer, so every repetition lasts exactly as long as asked.
const block = 128

export function createRoll(ctx:BaseAudioContext,source:AudioNode,target:AudioNode) {
  const dry = new GainNode(ctx,{gain:1}), wet = new GainNode(ctx,{gain:0})
  const send = new GainNode(ctx,{gain:1}), back = new GainNode(ctx,{gain:0})
  const line = new DelayNode(ctx,{maxDelayTime:longest,delayTime:1})
  source.connect(dry).connect(target)
  source.connect(send).connect(line)
  line.connect(back).connect(line)
  const level = new DelayNode(ctx,{maxDelayTime:1,delayTime:block/ctx.sampleRate})
  line.connect(level).connect(wet).connect(target)
  // The line holds the original sound only from this moment on.
  let since = 0
  let begun:number|undefined

  function turn(on:boolean,at:number) {
    for (const [{gain},open] of [[dry,!on],[send,!on],[back,on],[wet,on]] as const) {
      gain.cancelScheduledValues(ctx.currentTime)
      gain.setTargetAtTime(+open,at,slope)
      // The loop must neither fade nor grow, so the exact value is set at the end.
      gain.setValueAtTime(+open,at+settled)
    }
  }
  function stop() {
    if (begun===undefined) return
    const now = ctx.currentTime
    if (now>=begun) since = now+settled
    begun = undefined
    turn(false,now)
  }
  // Both values are real seconds: the length of the piece and the time until its end on the grid.
  function start(length:number,wait:number) {
    stop()
    const exact = Math.round(length*ctx.sampleRate)/ctx.sampleRate
    if (!(exact>=shortest && exact<=longest)) return false
    const now = ctx.currentTime
    let at = now+Math.max(0,wait)
    while (at<now+2*settled || at-length<since) at += length
    line.delayTime.cancelScheduledValues(now)
    line.delayTime.setValueAtTime(exact-block/ctx.sampleRate,now+settled)
    begun = at
    turn(true,at)
    return true
  }
  return {start,stop}
}
export type Roll = ReturnType<typeof createRoll>
