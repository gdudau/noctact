const {app,ipcMain,shell} = require('electron')
const {mkdir} = require('node:fs/promises')
const {join} = require('node:path')
const {record} = require('./tape.cjs')
const mp3 = require('./mp3File.cjs')
const wav = require('../../packages/recording/wav.cjs')
const { tr } = require('../../packages/language/translate.mjs')

const biggest = 1024*1024
const place = ()=>join(app.getPath('music'),'NOCTACT')

function explain(code) {
  switch (code) {
    case 'ENOSPC': return tr('Spațiu insuficient pe disc pentru înregistrare.')
    case 'LIMIT': return tr('Înregistrarea a atins limita de 4 GB a formatului WAV.')
    case 'SLOW': return tr('Discul nu a ținut pasul cu înregistrarea.')
    case 'FFMPEG': return tr('Pentru MP3 este nevoie de FFmpeg cu libmp3lame, disponibil în PATH.')
    case 'MP3': return tr('Codarea MP3 s-a oprit neașteptat.')
    default: return tr('Nu am putut scrie în Muzică/NOCTACT.')
  }
}
const valid = file=>file?.type==='mp3' ? mp3.valid(file) : file?.type==='wav' && wav.valid(file)
const told = saved=>({...saved,problem:saved.problem && explain(saved.problem)})

// The page sends only samples. The name, the folder and the file stay in this process.
function registerRecording(window,trusted) {
  let tape, starting = false, closed = false
  const open = new Set()
  function finish() {
    const current = tape
    tape = undefined
    if (!current) return Promise.resolve(null)
    const work = current.finish()
    open.add(work)
    void work.finally(()=>open.delete(work))
    return work
  }
  ipcMain.handle('recording:start',async(event,rate,file)=>{
    if (!trusted(event) || !Number.isInteger(rate) || rate<8000 || rate>384000 || !valid(file)) throw Error(tr('Acces indisponibil'))
    if (tape || starting) return {problem:tr('O înregistrare este deja pornită.')}
    starting = true
    try {
      const next = await record(place(),rate,file,{failed(saved) {
        if (tape===next) tape = undefined
        if (!closed && !window.isDestroyed()) window.webContents.send('recording:ended',told(saved))
      }})
      tape = next
      if (closed) await finish()
      return {name:next.name}
    } catch (error) {
      console.error(error)
      return {problem:explain(error.code)}
    } finally {starting = false}
  })
  ipcMain.on('recording:write',(event,block)=>{
    if (!trusted(event) || !tape || !(block instanceof ArrayBuffer)) return
    if (block.byteLength && block.byteLength<=biggest && block.byteLength%8===0) tape.write(new Float32Array(block))
  })
  ipcMain.handle('recording:stop',async event=>{
    if (!trusted(event)) throw Error(tr('Acces indisponibil'))
    const saved = await finish()
    return saved && told(saved)
  })
  ipcMain.handle('recording:mp3',event=>trusted(event) && mp3.available())
  ipcMain.handle('recording:open',async event=>{
    if (!trusted(event)) return false
    await mkdir(place(),{recursive:true})
    return !await shell.openPath(place())
  })
  window.webContents.on('render-process-gone',()=>void finish())
  window.on('closed',()=>{
    closed = true
    void finish()
  })
  // The last blocks reach the disk before the process ends.
  app.on('will-quit',event=>{
    if (!open.size) return
    event.preventDefault()
    void Promise.allSettled(open).then(()=>app.quit())
  })
}
module.exports = {registerRecording}
