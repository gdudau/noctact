import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { command, initial, shortcut } from '../packages/keyboard/layout.ts'
import { readProfiles } from '../packages/keyboard/storage.ts'
import { releaseSlider } from '../packages/keyboard/usePointerFocus.ts'
import { compensation, threshold } from '../packages/audio/limiter.ts'

test('Play, CUE, SYNC și Stop au taste implicite pe ambele deck-uri',()=>{
  for (const side of ['A','B']) for (const action of ['play','cue','sync','stop']) {
    assert.ok(shortcut(initial,side+action),side+action)
  }
  assert.equal(command(initial,'Digit1'),'Apad0')
  assert.equal(command(initial,'KeyQ'),'Bpad0')
})

test('profilurile salvate primesc transportul doar pe taste libere',()=>{
  const saved = {0:{full:true,keys:{KeyA:'BEcho',KeyP:'Bplay'}}}
  const store = {'deckforge.keyboard.v2':JSON.stringify(saved)}
  const layout = readProfiles(key=>store[key]??null)[0]
  assert.equal(command(layout,'KeyA'),'BEcho')
  assert.equal(shortcut(layout,'Aplay'),'')
  assert.equal(shortcut(layout,'Bplay'),'P')
  assert.equal(command(layout,'KeyS'),'Acue')
  assert.equal(command(layout,'BracketLeft'),undefined)
  store['deckforge.keyboard.v3'] = JSON.stringify({0:{full:true,keys:{}}})
  assert.deepEqual(readProfiles(key=>store[key]??null)[0].keys,{})
})

test('doar glisoarele eliberează focusul după mouse',t=>{
  const original = globalThis.HTMLElement
  t.after(()=>{globalThis.HTMLElement = original})
  globalThis.HTMLElement = class {
    constructor(range) {this.range = range}
    matches() {return this.range}
    blur() {this.blurred = true}
  }
  const slider = new HTMLElement(true), field = new HTMLElement(false)
  releaseSlider(slider)
  releaseSlider(field)
  releaseSlider(null)
  assert.equal(slider.blurred,true)
  assert.equal(field.blurred,undefined)
})

test('limitatorul compensează amplificarea automată Web Audio',()=>{
  const fullRange = 10**(threshold*(1-1/20)/20)
  assert.ok(Math.abs((1/fullRange)**.6*compensation()-1)<1e-12)
})

test('meniul Electron nu conține reîncărcare sau închiderea ferestrei',()=>{
  const source = readFileSync(new URL('../apps/desktop/guard.cjs',import.meta.url),'utf8')
  assert.doesNotMatch(source,/role:'(?:reload|forceReload|close|windowMenu|viewMenu|fileMenu)'/)
})
