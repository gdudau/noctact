import { test } from 'node:test'
import assert from 'node:assert/strict'
import { alignment } from '../packages/audio/beat.mjs'
import { fits, transposed } from '../packages/audio/harmony.mjs'
import { following, raised, ranges, reach } from '../packages/audio/range.ts'
import { readOptions, standard } from '../packages/ui/options.ts'

test('intervalul cuprinde mereu tempoul curent, deci schimbarea lui nu mută nimic',()=>{
  assert.equal(reach(6,1),6)
  assert.equal(reach(6,1.06),6)
  assert.equal(reach(6,.88),16)
  assert.equal(reach(25,.88),25)
  assert.equal(reach(6,1.5),50)
  const walk = rate=>{
    const seen = []
    for (let range=reach(6,rate),i=0;i<6;i++) {
      seen.push(range)
      range = following(range,rate)
    }
    return seen
  }
  assert.deepEqual(walk(1),[...ranges,6])
  assert.deepEqual(walk(1.2),[25,50,25,50,25,50])
})

test('limita largă alege raportul care schimbă cel mai puțin piesa',()=>{
  const at = (target,source,limit)=>alignment({bpm:target,offset:0},{bpm:source,offset:0},0,0,1,false,limit)?.rate
  assert.equal(at(100,125),undefined)
  assert.equal(at(100,125,.25),1.25)
  assert.equal(at(100,126,.25),undefined)
  assert.ok(Math.abs(at(170,90,.5)-180/170)<1e-9)
  assert.ok(Math.abs(at(174,87)-1)<1e-9)
})

test('fără key lock, tonalitatea auzită urmează tempoul',()=>{
  assert.equal(transposed('8A',0),'8A')
  assert.equal(transposed('8A',1),'3A')
  assert.equal(transposed('Am',-1),'1A')
  assert.equal(transposed('C',2),'10B')
  assert.equal(transposed(null,1),null)
  assert.equal(transposed('altceva',1),'altceva')
  assert.equal(Math.round(raised(1.06)),1)
  assert.equal(Math.round(raised(1.02)),0)
  assert.equal(fits('8A',transposed('8A',Math.round(raised(1.06)))),false)
})

test('key lock și intervalul se citesc pentru fiecare deck',()=>{
  assert.deepEqual(readOptions('{}').keyLock,[true,true])
  const read = readOptions('{"keyLock":[false],"tempoRange":[50,7]}')
  assert.deepEqual([read.keyLock,read.tempoRange],[[false,true],[50,16]])
  assert.deepEqual(readOptions(JSON.stringify(standard)),standard)
})
