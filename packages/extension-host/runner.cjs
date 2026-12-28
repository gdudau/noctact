const {spawn} = require('node:child_process')
const {join} = require('node:path')
const { tr } = require('../language/translate.mjs')

// Node limits this process to reading its own file. It does not limit the network, so the guest gets no way to use it.
function spawnWorker(name) {
  const host = join(__dirname,name)
  const args = ['--permission','--allow-fs-read='+host,'--max-old-space-size=64',host]
  return spawn(process.execPath,args,{
    windowsHide:true,stdio:['pipe','pipe','ignore'],
    env:{ELECTRON_RUN_AS_NODE:'1',...(process.platform==='win32'?{SystemRoot:process.env.SystemRoot}:{})}
  })
}

function run(source,command,data,signal,texts={}) {
  return new Promise((resolve,reject)=>{
    const child = spawnWorker('worker.cjs')
    let output = ''
    let failure = ''
    function terminate(message) {
      failure = message
      child.kill('SIGKILL')
    }
    const abort = ()=>terminate(tr('Comandă anulată.'))
    const timer = setTimeout(()=>terminate(tr('Timp de execuție depășit.')),3000)
    signal.addEventListener('abort',abort,{once:true})
    if (signal.aborted) abort()
    child.stdout.setEncoding('utf8')
    child.stdout.on('data',chunk=>{
      if (output.length+chunk.length>32768) terminate(tr('Rezultat prea mare.'))
      else output+=chunk
    })
    child.stdin.on('error',()=>{})
    child.on('error',()=>{failure=tr('Procesul extensiei nu a putut porni.')})
    child.on('close',code=>{
      clearTimeout(timer)
      signal.removeEventListener('abort',abort)
      if (failure) return reject(Error(failure))
      try {
        const {result} = JSON.parse(output)
        if (code!==0 || typeof result!=='string' || result.length>4096) throw Error()
        resolve(result)
      } catch {
        reject(Error(tr('Comanda a eșuat sau a depășit limitele de execuție.')))
      }
    })
    child.stdin.write(JSON.stringify({source,command,data,texts})+'\n')
  })
}
module.exports = {run,spawnWorker}
