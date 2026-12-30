import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { within } from '../packages/ui/useSecondFinger.ts'

test('al doilea deget apasă butonul doar dacă se ridică deasupra lui',()=>{
  const box = {left:10,right:50,top:10,bottom:50}
  assert.ok(within({clientX:10,clientY:50},box))
  assert.ok(!within({clientX:51,clientY:30},box))
  assert.ok(!within({clientX:30,clientY:9},box))
})

test('mărimile pentru degete nu ating consola folosită cu mouse-ul',()=>{
  const css = readFileSync('packages/ui/touchDeck.css','utf8').replace(/\/\*[^]*?\*\//g,'')
  let depth = 0, outside = ''
  for (const sign of css) {
    if (sign==='}') depth--
    if (!depth && sign!=='}') outside += sign
    if (sign==='{') depth++
  }
  const heads = outside.split('{').map(part=>part.trim()).filter(Boolean)
  assert.ok(heads.length)
  assert.ok(heads.every(head=>head.startsWith('@media(pointer:coarse)')),heads.join(' | '))
})
