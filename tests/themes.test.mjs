import { test, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { complete, find, known, names, publish, themes } from '../packages/theme/themes.mjs'
import { guide } from '../packages/theme/guide.mjs'
import { dark, light } from '../packages/theme/palettes.mjs'
import { weak } from '../packages/theme/contrast.mjs'
import { readOptions } from '../packages/ui/options.ts'

const require = createRequire(import.meta.url)
const { manager } = require('../packages/extension-host/manager.cjs')
const { readExtension } = require('../packages/extension-host/manifest.cjs')
const { themeTemplate } = require('../packages/extension-host/themePack.cjs')
afterEach(()=>publish([]))

const manifest = patch=>({apiVersion:2,kind:'theme',id:'ana.zi',name:'Zi',version:'1.0.0',description:'Culori de zi',...patch})
function folder(t,files={}) {
  const dir = mkdtempSync(join(tmpdir(),'noctact-tema-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  for (const [name,data] of Object.entries(files)) writeFileSync(join(dir,name),typeof data==='string' ? data : JSON.stringify(data))
  return dir
}
const pack = (t,colors,patch,base='light')=>folder(t,{'manifest.json':manifest(patch),'theme.json':{base,colors}})

test('o temă se instalează, se înlocuiește, rămâne după repornire și se dezinstalează',async t=>{
  const place = folder(t), open = ()=>manager(join(place,'e.sqlite'),[],{})
  let host = open()
  t.after(()=>host.close())
  const [item] = await host.install(pack(t,{screen:'#ffd84d'}))
  assert.deepEqual([item.kind,item.enabled,item.permissions,item.theme.base,item.theme.changed],['theme',true,[],'light',1])
  await host.install(pack(t,{screen:'#ffcc00'},{version:'1.0.1'}))
  host.close()
  host = open()
  publish(host.themes())
  assert.deepEqual(themes().map(({id})=>id),['dark','light','ana.zi'])
  assert.deepEqual([find('ana.zi').colors.screen,find('ana.zi').colors.ink,find('ana.zi').scheme],['#ffcc00',light.ink,'light'])
  host.change('ana.zi','remove')
  publish(host.themes())
  assert.ok(!known('ana.zi'))
  assert.deepEqual(find('ana.zi').colors,dark)
})

test('o temă nu poate conține cod, stiluri sau culori necunoscute',async t=>{
  const refuse = (colors,patch,reason,base)=>assert.rejects(readExtension(pack(t,colors,patch,base)),reason)
  await refuse({},{main:'index.js'},/doar culori/)
  await refuse({},{permissions:['library:read']},/doar culori/)
  await refuse({},{},/theme.json/,'constructor')
  await assert.rejects(readExtension(folder(t,{'manifest.json':manifest(),'theme.json':'{'})),/theme.json/)
  for (const wrong of [{ink:'red'},{ink:'#fff'},{ink:'url(http://a)'},{ink:'#000000;x:y'},{ink:3},{inc:'#000000'},{toString:'#000000'}])
    await refuse(wrong,{},/Culoare greșită/)
})

test('modelul descrie fiecare culoare și se poate instala',async t=>{
  assert.deepEqual(Object.keys(guide).sort(),[...names].sort())
  const {files} = themeTemplate('light')
  assert.deepEqual(Object.keys(files),['manifest.json','theme.json','guide.json'])
  assert.deepEqual((await readExtension(folder(t,files))).theme,{base:'light',colors:light})
})

test('tema exemplu este citibilă, iar perechile greu de citit sunt numite',async t=>{
  const {theme,info} = await readExtension('examples/theme-dance-floor')
  assert.deepEqual(weak(complete(theme)),[])
  assert.deepEqual(info.theme.weak,[])
  const pale = await readExtension(pack(t,{dim:'#cccccc'}))
  assert.equal(pale.info.theme.weak[0].text,'dim')
})

test('tema salvată se păstrează și când pachetul ei nu este încă încărcat',()=>{
  assert.equal(readOptions('{"theme":"ana.zi"}').theme,'ana.zi')
  assert.equal(readOptions('{"theme":"<b>"}').theme,'dark')
  assert.equal(readOptions('{}').theme,'dark')
})
