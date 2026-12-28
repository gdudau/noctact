const vm = require('node:vm')

const largest = 16*1024*1024
const largestReply = 200000
let realm, input = ''

// Like in the one-command worker, only text enters and leaves. The guest receives no host object.
const wrap = source=>`"use strict";
  const dispatch = (() => {
    const {parse,stringify} = JSON
    const commands = new Map(), listeners = new Map()
    // The open requests of a connection, each one a paused generator.
    const open = new Map()
    let shown, source, texts = {}
    const say = (text,values={}) => String(Object.hasOwn(texts,text) ? texts[text] : text)
      .replace(/\\{(\\w+)\\}/g,(all,name)=>Object.hasOwn(values,name) ? String(values[name]) : all)
    // The host checks objects in detail before the interface receives them.
    const plain = value => {
      if (typeof value === 'string' ? value.length>4096 : !value || typeof value !== 'object') throw Error()
    }
    const callable = fn => {if (typeof fn !== 'function') throw Error()}
    const sdk = Object.freeze({
      tr:say,
      register(id,fn) {
        callable(fn)
        if (commands.has(id)) throw Error()
        commands.set(id,fn)
      },
      on(name,fn) {
        callable(fn)
        listeners.set(name,[...listeners.get(name)??[],fn])
      },
      show(value) {
        plain(value)
        shown = value
      },
      source(handlers) {
        if (source || !handlers || typeof handlers !== 'object') throw Error()
        source = handlers
      }
    })
    const activate = (function() {
      ${source}
      return activate
    })()
    const advance = (id,run,value) => {
      const {done,value:next} = run.next(value)
      if (done) open.delete(id)
      else open.set(id,run)
      return {done,value:next ?? null}
    }
    const begin = (id,{op,input}) => {
      callable(Object.hasOwn(source,op) && source[op])
      return advance(id,source[op](input))
    }
    return message => {
      const {kind,id,data,context} = parse(message)
      let result
      if (kind==='start') {
        texts = data ?? {}
        activate(sdk)
      }
      if (kind==='language') {
        texts = data
        for (const fn of listeners.get('language.change')??[]) fn()
      }
      if (kind==='command') result = commands.get(id)(context)
      if (kind==='event') for (const fn of listeners.get(id)??[]) fn(data,context)
      if (kind==='begin') result = begin(id,data)
      if (kind==='next') result = advance(id,open.get(id),data)
      if (kind==='drop') open.delete(id)
      if (kind==='command') plain(result)
      const latest = shown
      shown = undefined
      return stringify({result,shown:latest})
    }
  })()`

function answer(line) {
  const {seq,source,...message} = JSON.parse(line)
  let reply = {failed:true}
  try {
    if (message.kind==='start') {
      realm = vm.createContext(Object.create(null),{
        codeGeneration:{strings:false,wasm:false},microtaskMode:'afterEvaluate'
      })
      vm.runInContext(wrap(source),realm,{timeout:1000})
    }
    const result = vm.runInContext('dispatch('+JSON.stringify(JSON.stringify(message))+')',realm,{timeout:1000})
    if (typeof result==='string' && result.length<=largestReply) reply = JSON.parse(result)
  } catch { /* The host counts failures and decides when to stop. */ }
  process.stdout.write(JSON.stringify({seq,result:reply.result,shown:reply.shown,failed:reply.failed===true})+'\n')
}

process.stdin.setEncoding('utf8')
process.stdin.on('data',chunk=>{
  input += chunk
  if (input.length>largest) process.exit(1)
  if (!chunk.includes('\n')) return
  const lines = input.split('\n')
  input = lines.pop()
  lines.forEach(answer)
})
process.stdin.on('end',()=>process.exit(0))
