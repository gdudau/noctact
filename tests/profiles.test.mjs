import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bind, initial, command, defaults, parse, resolve, shortcut } from '../packages/keyboard/layout.ts'
import { folders, inside } from '../packages/sources/folders.ts'

test('numpad independent, profil de playlist și revenire la profilul personal',()=>{
  const personal = bind(initial,'Numpad1','AEcho')
  const playlist = bind(personal,'Numpad1','BReverb')
  const saved = parse(JSON.stringify({0:personal,42:playlist}))
  assert.equal(command(resolve(saved,42),'Numpad1'),'BReverb')
  assert.equal(command(resolve(saved,7),'Numpad1'),'AEcho')
  assert.equal(command(resolve(saved,42),'Digit1'),'Apad0')
  assert.equal(command({...personal,full:false},'Numpad1'),undefined)
  assert.equal(shortcut(personal,'AEcho'),'N1')
  delete saved[42]
  assert.deepEqual(resolve(saved,42),personal)
})

test('reasignarea elimină conflictul și lasă setările inițiale intacte',()=>{
  const next = bind(initial,'KeyQ','Apad0')
  assert.equal(command(next,'Digit1'),undefined)
  assert.equal(shortcut(next,'Bpad0'),'')
  assert.equal(command(initial,'KeyQ'),'Bpad0')
  assert.equal(command(bind(next,'KeyQ',''),'KeyQ'),undefined)
  assert.deepEqual(parse('{"0":{"full":true,"keys":{"KeyA":"bad","KeyF":"Aplay"}}}')[0].keys,{KeyF:'Aplay'})
})

test('Explorer separă directoarele cu prefix comun și include subdirectoare',()=>{
  const nested = folders(['C:/Mix','C:/Mix/Set','C:/Mixuri','/home/dj'].map(folder=>({folder})))
  assert.equal(nested.get('C:').children.get('Mix').count,2)
  assert.equal(nested.get('home').children.get('dj').path,'/home/dj')
  assert.ok(inside('C:/Mix/Set','C:/Mix'))
  assert.ok(!inside('C:/Mixuri','C:/Mix'))
})

test('profilurile vechi primesc comenzile noi fără suprascrierea tastelor ocupate',()=>{
  const saved = parse(JSON.stringify({5:{full:false,keys:{ArrowLeft:'Aplay',KeyA:'BEcho'}}}),defaults)
  const layout = resolve(saved,5)
  assert.equal(command(layout,'ArrowLeft'),'Aplay')
  assert.equal(command(layout,'KeyA'),'BEcho')
  assert.equal(command(layout,'BracketLeft'),'Aload')
  assert.equal(command(layout,'BracketRight'),'Bload')
  assert.equal(shortcut(layout,'Mleft'),'')
  assert.equal(shortcut(layout,'Mright'),'→')
  assert.equal(layout.full,false)
  const cleared = bind(layout,'BracketRight','')
  assert.equal(command(parse(JSON.stringify({5:cleared}))[5],'BracketRight'),undefined)
})

test('crossfader reglabil, limitat și centrat exact',async()=>{
  const {crossPosition} = await import('../packages/keyboard/layout.ts')
  assert.equal(crossPosition(.95,'right',20),1)
  assert.equal(crossPosition(-.99,'left',5),-1)
  assert.equal(crossPosition(.03,'left',2),.01)
  assert.equal(crossPosition(.03,'center',5),0)
  assert.equal(crossPosition(.03,'cutB',1),1)
  assert.equal(crossPosition(.03,'cutA',1),-1)
  assert.equal(command(initial,'Backslash'),'Mcenter')
  assert.equal(command(initial,'ArrowUp'),'Lprev')
  assert.equal(command(initial,'ArrowDown'),'Lnext')
  assert.equal(shortcut(initial,'Aload'),'[')
  assert.equal(shortcut(initial,'Bload'),']')
})

test('fiecare tastă configurabilă apare o dată și păstrează maparea',async()=>{
  const {rows,pad,visualRows,reserved} = await import('../packages/keyboard/physical.ts')
  const codes = [...rows.flat(),...pad]
  assert.deepEqual(visualRows.flat().filter(c=>!reserved[c]),rows.flat())
  assert.equal(codes.length,new Set(codes).size)
  for (const code of codes) {
    const layout = bind(initial,code,'Mright')
    assert.equal(command(parse(JSON.stringify({0:layout}))[0],code),'Mright')
  }
})
