// A smaller change of tempo is not heard in the key. Correcting it would only move the sound off the beat.
const same = .001

// Chromium keeps the key by joining tiny pieces of sound a hundred times a second, which makes held notes
// waver. Here the track only plays faster or slower, exactly, and the key is put back afterwards.
export function createKeyLock(ctx:BaseAudioContext,media:HTMLMediaElement,source:AudioNode,loading?:Promise<void>) {
  const output = ctx.createGain()
  let node:AudioWorkletNode|undefined
  let lock = true
  source.connect(output)
  function apply() {
    // Without the module Chromium keeps the key by itself.
    media.preservesPitch = !node && lock
    if (node) node.parameters.get('speed')!.value = lock && Math.abs(media.playbackRate-1)>=same ? 1/media.playbackRate : 1
  }
  loading?.then(()=>{
    // The delay is the same with the key free, so two decks stay together whatever they use.
    node = new AudioWorkletNode(ctx,'deckforge-pitch',{channelCount:2,channelCountMode:'explicit',outputChannelCount:[2]})
    source.disconnect(output)
    source.connect(node).connect(output)
    apply()
  }).catch(()=>{ /* A page saved as one file has no module beside it. */ })
  media.addEventListener('ratechange',apply)
  return {output,set(value:boolean) {
    lock = value
    apply()
  }}
}
