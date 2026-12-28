const vm = require('node:vm')

// Only JSON data crosses into the guest context. No host functions are injected.
async function execute() {
  const fs = require('node:fs')
  const bytes = Buffer.alloc(409600)
  let length = 0
  while (length<bytes.length) {
    const n = fs.readSync(0,bytes,length,bytes.length-length,null)
    if (!n) break
    length+=n
    if (bytes[length-1]===10) break
  }
  const raw = bytes.toString('utf8',0,length)
  const {source,command,data,texts={}} = JSON.parse(raw)
  const realm = vm.createContext(Object.create(null),{
    codeGeneration:{strings:false,wasm:false},microtaskMode:'afterEvaluate'
  })
  const code = `"use strict";
    (() => {
      const sdk = Object.freeze(${JSON.stringify(data)})
      const handlers = new Map()
      const texts = ${JSON.stringify(texts)}
      const say = (text,values={}) => String(Object.hasOwn(texts,text) ? texts[text] : text)
        .replace(/\\{(\\w+)\\}/g,(all,name)=>Object.hasOwn(values,name) ? String(values[name]) : all)
      function register(id,fn) {
        if (typeof fn !== 'function' || handlers.has(id)) throw Error()
        handlers.set(id,fn)
      }
      const activate = (function() {
        ${source}
        return activate
      })()
      activate(Object.freeze({...sdk,register,tr:say}))
      return handlers.get(${JSON.stringify(command)})()
    })()`
  const result = vm.runInContext(code,realm,{timeout:1000})
  if (typeof result!=='string' || result.length>4096) throw Error()
  fs.writeSync(1,JSON.stringify({result}))
}
execute().catch(()=>{process.exitCode=1})
