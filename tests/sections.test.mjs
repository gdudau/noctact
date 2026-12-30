import test from 'node:test'
import assert from 'node:assert/strict'
import { sections, proposals } from '../packages/audio/sections.mjs'

const hz = 120, bpm = 120
// Un kick la fiecare bătaie în măsurile pline și doar mijloc în rest. plan: [plin, măsuri]
function song(plan,lead=0) {
  const period = 60/bpm, total = lead+plan.reduce((sum,[,n])=>sum+n,0)*4*period
  const count = Math.round(total*hz), peaks = new Uint8Array(count), bands = new Uint8Array(count*3)
  let at = lead
  for (const [full,length] of plan) {
    const end = at+length*4*period
    for (let i=Math.round(at*hz);i<Math.min(count,Math.round(end*hz));i++) {
      const phase = ((i/hz-lead)%period)/period
      peaks[i] = full && phase<.4 ? 120 : 70
      bands.set(full && phase<.4 ? [255,60,40] : [10,255,120],i*3)
    }
    at = end
  }
  return {peaks,bands,seconds:total,beat:{bpm,offset:lead%period,bar:lead}}
}
const run = ({peaks,bands,seconds,beat})=>sections(peaks,bands,seconds,beat)
const close = (list,wanted)=>list.forEach((value,i)=>assert.ok(Math.abs(value-wanted[i])<.06,value+' ≠ '+wanted[i]))

test('secțiunile urmează intrarea, pauza, revenirea și ieșirea',()=>{
  const track = song([[false,8],[true,16],[false,8],[true,16],[false,8]],.5)
  const list = run(track)
  assert.deepEqual(list.map(({kind})=>kind),['intro','full','pause','full','outro'])
  close(list.map(({start})=>start),[0,16.5,48.5,64.5,96.5])
  assert.equal(list.at(-1).end,track.seconds)
  const found = proposals(list,track.beat)
  assert.deepEqual(found.map(({kind})=>kind),['start','full','pause','return','outro'])
  close(found.map(({time})=>time),[.5,16.5,48.5,64.5,96.5])
})

test('o umplutură de două măsuri nu este o secțiune, iar o piesă fără schimbări nu primește propuneri',()=>{
  assert.deepEqual(run(song([[false,8],[true,16],[false,2],[true,14]])).map(({kind})=>kind),['intro','full'])
  const flat = song([[true,40]])
  assert.deepEqual(run(flat),[])
  assert.deepEqual(proposals([],flat.beat),[])
})

test('fără măsuri cunoscute limita cade pe bătaia schimbării',()=>{
  const track = song([[false,8],[true,16],[false,8],[true,16]],.5)
  // Grila începe cu o bătaie mai târziu decât măsura.
  const list = run({...track,beat:{bpm,offset:.5}})
  close(list.map(({start})=>start),[0,16.5,48.5,64.5])
  const shifted = sections(track.peaks,track.bands,track.seconds,{bpm,offset:1})
  close(shifted.map(({start})=>start),[0,16.5,48.5,64.5])
})

test('fără ritm sau într-o piesă foarte scurtă nu se caută nimic',()=>{
  const {peaks,bands,seconds} = song([[false,8],[true,16]])
  assert.deepEqual(sections(peaks,bands,seconds,undefined),[])
  assert.deepEqual(run(song([[false,4],[true,4]])),[])
})
