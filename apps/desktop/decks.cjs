const { analyze } = require('./analyze.cjs')
const { decode } = require('./sounds.cjs')

// One job for each deck: the waveform of its track and the sound heard under the hand.
// open(id,signal) answers with the path of a local track, a stream, or nothing.
function createDecks({open,sounds,waves,learn}) {
  const jobs = new Map()
  function cancel(index) {
    jobs.get(index)?.abort()
    jobs.delete(index)
    sounds.drop(index)
  }
  function begin(index) {
    cancel(index)
    const job = new AbortController()
    jobs.set(index,job)
    return job.signal
  }
  async function listen(index,id,input,signal) {
    if (signal.aborted || !input) return
    await decode(input,sounds.begin(index,id),signal).catch(()=>{})
  }
  async function measure(index,id,duration) {
    const signal = begin(index)
    try {
      const input = await open(id,signal)
      if (!input || signal.aborted) return null
      const local = typeof input==='string'
      const known = local && await waves.read(input,duration)
      if (signal.aborted) return null
      if (known) {
        void listen(index,id,input,signal)
        learn(id,known)
        return known
      }
      let result
      try {
        result = await analyze(input,duration,signal,sounds.begin(index,id))
      } catch (error) {
        if (!local || signal.aborted) throw error
        // A full disk stops the sound, not the waveform.
        void listen(index,id,input,signal)
        result = await analyze(input,duration,signal)
      }
      if (local) {
        learn(id,result)
        void waves.write(input,duration,result).catch(()=>{})
      }
      return result
    } catch {
      return null
    }
  }
  // Tracks of a connection are not always analysed. Then their sound is asked for at the first touch.
  async function sound(index,id,at) {
    if (!sounds.holds(index,id)) {
      const signal = begin(index)
      // Taken at once, so the next touches wait for the same answer.
      sounds.begin(index,id)
      void (async()=>listen(index,id,await open(id,signal),signal))().catch(()=>{})
    }
    return sounds.read(index,at)
  }
  return {cancel,measure,sound,stop:()=>{[...jobs.keys()].forEach(cancel)}}
}
module.exports = {createDecks}
