import address from './tape.worklet.js?url&no-inline'

const ready = new WeakMap<BaseAudioContext,Promise<void>>()

// The module is loaded once per context. A failed load may be tried again.
export function prepare(ctx:BaseAudioContext) {
  let loading = ready.get(ctx)
  if (!loading) {
    loading = ctx.audioWorklet.addModule(address)
    ready.set(ctx,loading)
    loading.catch(()=>ready.delete(ctx))
  }
  return loading
}

// Copies what a node plays, as interleaved stereo float samples, in blocks of about a quarter of a second.
export function capture(source:AudioNode,receive:(block:ArrayBuffer)=>void) {
  const ctx = source.context
  const node = new AudioWorkletNode(ctx,'deckforge-tape',{
    channelCount:2,channelCountMode:'explicit',outputChannelCount:[2]
  })
  let finished = ()=>{}
  node.port.onmessage = ({data})=>data ? receive(data) : finished()
  source.connect(node)
  // The output stays silent. The connection only keeps the node running.
  node.connect(ctx.destination)
  return async function stop() {
    await new Promise<void>(done=>{
      finished = done
      // A suspended context may not answer.
      setTimeout(done,500)
      node.port.postMessage('stop')
    })
    node.port.onmessage = null
    source.disconnect(node)
    node.disconnect()
  }
}
