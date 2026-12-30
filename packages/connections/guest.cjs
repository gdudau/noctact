const {randomUUID} = require('node:crypto')
const {resident} = require('../extension-host/resident.cjs')
const { tr } = require('../language/translate.mjs')

const most = 2000

// The process of one connection. It starts when needed and closes when nobody asks for anything.
function guest(code,{rest=60000,start=resident,texts}={}) {
  let process, timer, busy = 0
  function stop() {
    clearTimeout(timer)
    process?.stop()
    process = undefined
  }
  function ask(...message) {
    if (!process) {
      const mine = process = start(code,{texts,stopped:()=>{if (process===mine) process = undefined}})
    }
    return process.ask(...message)
  }
  // Runs one operation. The connection says what it needs, the application does it and gives the answer back.
  async function run(op,input,perform) {
    const id = randomUUID()
    clearTimeout(timer)
    busy++
    let turn
    try {
      turn = await ask('begin',id,{op,input})
      for (let count=0;!turn.done;count++) {
        if (count>=most) throw Error(tr('Conexiunea a cerut prea mulți pași.'))
        turn = await ask('next',id,await perform(turn.value))
      }
      return turn.value
    } finally {
      if (!turn?.done) process?.ask('drop',id).catch(()=>{})
      if (!--busy) {
        timer = setTimeout(stop,rest)
        // Only Node waits for its clocks before it closes.
        timer.unref?.()
      }
    }
  }
  return {run,stop}
}
module.exports = {guest}
