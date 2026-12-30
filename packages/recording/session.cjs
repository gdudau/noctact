const {fault} = require('./fault.cjs')

const reserve = 128*1024*1024
const backlog = 32*1024*1024

function label(date) {
  const two = value=>String(value).padStart(2,'0')
  return 'NOCTACT '+[date.getFullYear(),two(date.getMonth()+1),two(date.getDate())].join('-')+' '+
    [date.getHours(),date.getMinutes(),date.getSeconds()].map(two).join('-')
}

// One recording in progress. The mix arrives as interleaved stereo float samples. Blocks are written in order,
// one at a time, by an output that knows the format. The disk belongs to the caller.
function session({name,file,output,free,failed=()=>{},pace=4000}) {
  let waiting = 0, last = Date.now()
  let problem, ending
  let chain = Promise.resolve()
  function fail(code) {
    if (problem) return
    problem = code
    // During a requested stop the problem is part of its answer.
    if (!ending) void finish().then(failed)
  }
  async function step(samples) {
    if (problem) return
    await output.append(samples)
    if (Date.now()-last<pace) return
    await output.seal()
    last = Date.now()
    if (await free()<reserve) throw fault('ENOSPC')
  }
  function write(samples) {
    if (problem || ending) return
    const {byteLength} = samples
    if (waiting+byteLength>backlog) return fail('SLOW')
    waiting += byteLength
    chain = chain.then(()=>step(samples)).catch(error=>fail(error.code??'EIO')).finally(()=>{waiting -= byteLength})
  }
  function finish() {
    ending ??= chain.catch(()=>{}).then(async()=>{
      try {await output.end(!problem)}
      catch (error) {problem ??= error.code??'EIO'}
      await file.close().catch(()=>{})
      return {name,seconds:output.seconds(),problem}
    })
    return ending
  }
  return {name,write,finish}
}
module.exports = {session,label,reserve}
