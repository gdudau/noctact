import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createLoop } from '../packages/audio/loop.worklet.js'

const rate = 48000
// Plays a made up track through the loop. The orders say at which frame each part is asked for.
function play(make,seconds,orders=[]) {
  const loop = createLoop(rate), out = new Float32Array(rate*seconds)
  for (let at=0;at<out.length;at+=128) {
    for (const [when,part] of orders) if (when>=at && when<at+128) loop.repeat(part,at)
    const block = Float32Array.from({length:128},(_,i)=>make(at+i))
    loop.process([block,block],[out.subarray(at,at+128),new Float32Array(128)],at)
  }
  return out
}
const noise = i=>Math.sin(i*i*.37)*.5

test('fără buclă sunetul trece neschimbat și fără întârziere',()=>{
  const out = play(noise,1)
  for (let i=0;i<out.length;i+=17) assert.equal(out[i],Math.fround(noise(i)))
})

test('bucla repetă exact același sunet, la distanță exactă, și la lungimi care nu sunt întregi',()=>{
  const tail = 60000, length = 24000.4
  const out = play(noise,3,[[tail-4000,{tail,length,from:tail-length}]])
  const start = Math.round(tail-length)
  for (let turn=0;turn<3;turn++) for (let i=10;i<23000;i+=31) {
    const at = Math.ceil(tail+turn*length)+i
    assert.ok([-1,0,1].some(d=>Math.abs(out[at]-noise(start+i+d))<1e-6),turn+' '+i)
  }
})

test('memoria preia sunetul înainte de capătul buclei fără nicio schimbare, oricum s-ar rotunji lungimea',()=>{
  for (let k=0;k<40;k++) {
    const tail = 60000, length = 23000+k*41.37
    // The two may differ by a part of a frame. A frame read too early would be silence.
    const out = play(noise,2,[[tail-3400,{tail,length,from:tail-.4-length}]])
    for (let i=tail-3600;i<tail-400;i++) assert.ok(Math.abs(out[i]-noise(i))<1e-6,k+' '+i)
  }
})

test('îmbinarea nu are gol și nu are salt',()=>{
  // Whole periods fit in the loop, so a perfect join cannot be told from the note itself.
  const note = i=>.5*Math.sin(2*Math.PI*440*i/rate)
  const tail = 96000, length = 48000
  const out = play(note,4,[[tail-3000,{tail,length,from:tail-length}]])
  for (let i=1000;i<out.length;i++) assert.ok(Math.abs(out[i]-note(i))<1e-4,String(i))
  // Two unlike sounds keep about the same power through the join.
  const wild = play(noise,3,[[60000-3000,{tail:60000,length:24000,from:36000}]])
  const power = (from,n=192)=>wild.slice(from,from+n).reduce((s,x)=>s+x*x,0)/n
  for (let i=59000;i<60400;i+=96) assert.ok(power(i)>.05 && power(i)<.25,i+' '+power(i))
})

test('o buclă mai scurtă se taie din aceeași memorie, iar ieșirea revine la piesă',()=>{
  const tail = 60000, length = 24000, start = tail-length
  const out = play(noise,3,[[tail-4000,{tail,length,from:start}],[76800,{tail:tail-12000,length:12000,from:start}],[110080,undefined]])
  // The second half of the first part is never heard again.
  const phase = (100000-start)%12000
  assert.ok(Math.abs(out[100000]-noise(start+phase))<1e-6)
  for (let i=111000;i<out.length;i+=101) assert.equal(out[i],Math.fround(noise(i)))
})
