const {spawnWorker} = require('./runner.cjs')
const { tr, watch } = require('../language/translate.mjs')

const patience = 3000
const longest = 262144
const backlog = 40
const attempts = 3

// One extension that stays open and keeps its state between events and commands.
function resident(source,{texts=()=>({}),shown=()=>{},stopped=()=>{}}={}) {
  const child = spawnWorker('session.cjs')
  const waiting = new Map()
  let last = 0, failures = 0, output = '', reason = ''
  function terminate(message) {
    if (reason) return
    reason = message
    unwatch()
    child.kill('SIGKILL')
    for (const job of waiting.values()) {
      clearTimeout(job.timer)
      job.reject(Error(message))
    }
    waiting.clear()
    stopped(message)
  }
  // The extension follows the language of the interface.
  const unwatch = watch(()=>{send({kind:'language',data:texts()}).catch(()=>{})})
  function send(message) {
    if (reason) return Promise.reject(Error(reason))
    return new Promise((resolve,reject)=>{
      const seq = ++last
      const timer = setTimeout(()=>terminate(tr('Extensia nu a răspuns la timp și a fost oprită.')),patience)
      waiting.set(seq,{resolve,reject,timer})
      child.stdin.write(JSON.stringify({...message,seq})+'\n')
    })
  }
  function receive(line) {
    let answer
    try {answer = JSON.parse(line)} catch {return terminate(tr('Extensia a trimis un răspuns invalid.'))}
    const job = waiting.get(answer.seq)
    if (!job) return
    waiting.delete(answer.seq)
    clearTimeout(job.timer)
    try {
      if (answer.shown!==undefined) shown(answer.shown)
    } catch (error) {
      job.reject(error)
      return terminate(error.message)
    }
    if (answer.failed) job.reject(Error(tr('Comanda a eșuat sau a depășit limitele de execuție.')))
    else job.resolve(answer.result)
  }
  child.stdout.setEncoding('utf8')
  child.stdout.on('data',chunk=>{
    output += chunk
    const lines = output.split('\n')
    output = lines.pop()
    if (output.length>longest) return terminate(tr('Rezultat prea mare.'))
    lines.forEach(receive)
  })
  child.stdin.on('error',()=>{})
  child.on('error',()=>terminate(tr('Procesul extensiei nu a putut porni.')))
  child.on('close',()=>terminate(tr('Extensia s-a închis neașteptat.')))
  send({kind:'start',source,data:texts()}).catch(()=>terminate(tr('Extensia nu a putut porni. Verifică funcția activate.')))
  return {
    command:(id,context)=>send({kind:'command',id,context}),
    ask:(kind,id,data)=>send({kind,id,data}),
    // A slow extension loses events instead of delaying the application.
    event(id,data,context) {
      if (reason || waiting.size>=backlog) return
      send({kind:'event',id,data,context}).then(()=>{failures = 0},()=>{
        if (++failures>=attempts) terminate(tr('Oprită după erori repetate.'))
      })
    },
    stop:()=>terminate(tr('Extensia a fost oprită.'))
  }
}
module.exports = {resident}
