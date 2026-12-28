// Exponential sweep. At centre both filters sit at their pass-through limits.
export function cutoffs(value,sampleRate) {
  const max = sampleRate/2
  const amount = Math.min(1,Math.abs(value)/100)
  return {
    low: value<0 ? max*(80/max)**amount : max,
    high: value>0 ? 20*(Math.min(12000,max)/20)**amount : 0
  }
}
