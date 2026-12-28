import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { audit, scan } from '../tools/audit.mjs'

const file = (lines,bytes=1000) => ({'module.ts':{lines,bytes}})
test('prag inclusiv, fără scurtături prin comprimare',()=>{
  assert.equal(audit(file(200),{}).errors.length,0)
  assert.equal(audit(file(201),{}).errors.length,1)
  assert.equal(audit(file(10,12289),{}).errors.length,1)
})
test('o excepție redusă nu poate crește la loc',()=>{
  const {next} = audit(file(230),{'module.ts':250})
  assert.deepEqual(next,{'module.ts':230})
  assert.equal(audit(file(231),next).errors.length,1)
  assert.deepEqual(audit(file(200),next).next,{})
  assert.deepEqual(audit({},next).next,{})
})

test('resursele skill-urilor sunt excluse, iar tema aplicației rămâne auditată',t=>{
  const root = mkdtempSync(join(tmpdir(),'deckforge-audit-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const css = 'body { color: white; }\n'.repeat(622)
  for (const dir of ['.agents/skills/wireframe/references','.claude/skills/theme','packages/ui']) {
    mkdirSync(join(root,dir),{recursive:true})
    writeFileSync(join(root,dir,'theme.css'),css)
  }
  writeFileSync(join(root,'skills-lock.json'),' '.repeat(13000)+'{}')
  const files = scan(root)
  assert.deepEqual(Object.keys(files),['packages/ui/theme.css'])
  const {errors} = audit(files,{})
  assert.equal(errors.length,2)
  assert.match(errors[0],/622 linii/)
  assert.match(errors[1],/octeți/)
})
