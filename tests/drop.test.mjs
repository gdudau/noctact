import { test } from 'node:test'
import assert from 'node:assert/strict'
import { capture, scan } from '../packages/sources/drop.ts'
import { importTracks } from '../packages/sources/local.ts'

const song = name => new File(['abc'],name,{lastModified:1})
const entry = name => ({isDirectory:false,file:ok=>ok(song(name))})
function directory(...pages) {
  return {isDirectory:true,createReader:()=>({readEntries:ok=>ok(pages.shift()??[])})}
}

test('drop director cu peste 100 de fișiere, subdirector, duplicat și eroare de acces',async()=>{
  const first = Array.from({length:100},(_,i)=>entry(i+'.flac'))
  const broken = {isDirectory:false,file:(_,fail)=>fail(new Error())}
  const nested = directory([entry('100.MP3'),broken,entry('0.flac'),entry('cover.jpg')])
  const folder = directory(first,[nested],[entry('final.wav')])
  const transfer = {items:[{kind:'file',webkitGetAsEntry:()=>folder}],files:[]}
  const sources = capture(transfer)
  transfer.items.length=0
  const updates = []
  const {files,errors} = await scan(sources,n=>updates.push(n))
  assert.equal(errors,1)
  assert.equal(files.length,104)
  assert.equal(importTracks(files,[]).length,102)
  assert.equal(updates.at(-1),104)
})
test('directoare goale, selecție multiplă și fișiere simple',async()=>{
  const f = song('solo.mp3')
  const roots = capture({items:[],files:[f]})
  const {files} = await scan([...roots,directory(),directory([entry('A.wav')])],()=>{})
  assert.deepEqual(files.map(f=>f.name),['solo.mp3','A.wav'])
})
