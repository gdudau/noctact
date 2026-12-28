import {test} from 'node:test'
import assert from 'node:assert/strict'
import {advance,notches,read} from '../packages/ui/relative.ts'

const gain={min:-12,max:12,step:.1,detent:.4}

test('butonul se oprește la limită și răspunde imediat la întoarcere',()=>{
  const top=advance(11,50,gain,false)
  assert.equal(top,12)
  assert.equal(read(advance(top,-1,gain,false),gain,false),11)
})

test('faderul rămâne sub cursor după depășirea capătului',()=>{
  const scale={min:-1,max:1,step:.01}
  const past=advance(.9,.5,scale,true)
  assert.equal(read(past,scale,false),1)
  assert.equal(read(advance(past,-.5,scale,true),scale,false),.9)
})

test('poziția neutră se prinde ușor, iar reglajul fin o poate ocoli',()=>{
  assert.equal(read(.3,gain,false),0)
  assert.equal(read(.3,gain,true),.3)
  assert.equal(read(3.14159,gain,false),3.1)
})

test('o treaptă a rotiței are aceeași mărime în pixeli și linii',()=>{
  const wheel=(deltaY,deltaMode=0,deltaX=0)=>notches({deltaX,deltaY,deltaMode})
  assert.equal(wheel(-120),1)
  assert.equal(wheel(3,1),-1)
  assert.equal(wheel(-10),.1)
  assert.equal(wheel(0,0,-100),1)
})
