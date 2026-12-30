const {hear} = require('./tempo.cjs')

// What the background analysis needs from the connections.
function listenTo(sources,signal) {
  return {
    accounts:()=>sources.list().filter(({connected,scope})=>connected && scope),
    // Marked as related, so it does not cancel the search of the person.
    list:(id,offset)=>sources.call(id,'list','',offset,null,true),
    async hear(id,{id:track,duration}) {
      const lost = ()=>Object.assign(Error('server'),{code:'SERVER'})
      const response = await sources.flow(id,track,AbortSignal.any([signal,AbortSignal.timeout(180000)])).catch(()=>{throw lost()})
      if (response?.status!==200 || !response.body) {
        await response?.body?.cancel()
        throw lost()
      }
      return hear(response.body,duration??0,signal,true)
    }
  }
}
module.exports = {listenTo}
