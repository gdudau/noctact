import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gains } from '../packages/audio/curve.mjs'

test('crossfader la capete și centru',()=>{
  assert.deepEqual(gains(-1),[1,0])
  assert.ok(gains(1)[0]<1e-12)
  assert.equal(gains(1)[1],1)
  assert.ok(gains(0).every(g=>Math.abs(g-Math.SQRT1_2)<1e-12))
})
test('putere constantă pe toată cursa',()=>{
  for (let i=-100;i<=100;i++) {
    const [a,b]=gains(i/100)
    assert.ok(Math.abs(a*a+b*b-1)<1e-12)
  }
})
