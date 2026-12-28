import { test, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { choose, known, languages, publish } from '../packages/language/dictionaries.mjs'
import { current, plural, tr } from '../packages/language/translate.mjs'
import { readOptions } from '../packages/ui/options.ts'

const require = createRequire(import.meta.url)
const { manager } = require('../packages/extension-host/manager.cjs')
const { readExtension, parse } = require('../packages/extension-host/manifest.cjs')
const { template, catalog } = require('../packages/extension-host/languagePack.cjs')
const { localize } = require('../packages/extension-host/localize.cjs')
afterEach(()=>{publish([]);choose('ro')})

const manifest = patch=>JSON.stringify({apiVersion:2,kind:'language',id:'ana.franceza',language:'fr',name:'Français',
  version:'1.0.0',description:'NOCTACT en français',...patch})
const texts = {'Limbi':'Langues','Încarcă pe deck {side}':'Charger sur le deck {side}','Setări':'',
  '{count} de piese':{one:'{count} titre',other:'{count} titres',many:''}}
function folder(t,files) {
  const dir = mkdtempSync(join(tmpdir(),'dga181-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  for (const [name,data] of Object.entries(files)) writeFileSync(join(dir,name),typeof data==='string' ? data : JSON.stringify(data))
  return dir
}
const good = t=>folder(t,{'manifest.json':manifest(),'texts.json':texts})

test('a pack is installed, used, kept after a restart and removed',async t=>{
  const place = folder(t,{})
  const open = ()=>manager(join(place,'e.sqlite'),[],{})
  let host = open()
  t.after(()=>host.close())
  const [item] = await host.install(good(t))
  assert.deepEqual([item.kind,item.enabled,item.language.code,item.language.done,item.permissions],['language',true,'fr',3,[]])
  assert.equal(item.language.total,Object.keys(catalog()).length)
  await assert.rejects(host.install(folder(t,{'manifest.json':manifest({id:'ion.franceza'}),'texts.json':texts})),/există deja/)
  await assert.rejects(host.install(folder(t,{'manifest.json':manifest({id:'ion.engleza',language:'en'}),'texts.json':texts})),/există deja/)
  host.close()
  host = open()
  publish(host.languages())
  assert.deepEqual(languages().map(({id})=>id),['en','ro','fr'])
  choose('fr')
  assert.equal(tr('Încarcă pe deck {side}',{side:'B'}),'Charger sur le deck B')
  assert.equal(tr('Setări'),'Setări')
  assert.deepEqual([1,2,20].map(n=>plural(n,'o piesă','{count} piese','{count} de piese')),['1 titre','2 titres','20 titres'])
  host.change(item.id,'remove')
  publish(host.languages())
  assert.equal(current(),'en')
  assert.ok(!known('fr'))
})

test('wrong packs are refused with a clear reason',async t=>{
  const refuse = (patch,data,reason)=>assert.rejects(readExtension(folder(t,{'manifest.json':manifest(patch),'texts.json':data})),reason)
  await refuse({language:'xx'},texts,/Cod de limbă/)
  await refuse({language:'../fr'},texts,/Cod de limbă/)
  await refuse({language:'ar'},texts,/dreapta la stânga/)
  await refuse({main:'index.js'},texts,/doar texte/)
  await refuse({permissions:['library:read']},texts,/doar texte/)
  await refuse({},[],/invalid/)
  for (const wrong of [{'Încarcă pe deck {side}':'Charger'},{'Limbi':'Langues {side}'},{'Limbi':3},{'Limbi':null},{'Limbi':'a\u202eb'},
    {'Limbi':'x'.repeat(1001)},{'{count} de piese':'{count} titres'},{'{count} de piese':{one:'un titre'}},
    {'{count} de piese':{other:'{count} titres',lots:'x'}},{'{count} de piese':{other:'{count} {place}'}}])
    await refuse({},wrong,/Traducere greșită/)
})

test('unknown and wrong texts never stop an installed pack',()=>{
  const {info,texts:kept} = parse(manifest(),JSON.stringify({...texts,'Text vechi':'Ancien','Setări':'{x}'}))
  assert.equal(info.language.unknown,1)
  assert.deepEqual(Object.keys(kept).sort(),['Limbi','{count} de piese','Încarcă pe deck {side}'].sort())
  const proto = parse(manifest(),'{"__proto__":{"a":"b"},"constructor":"x"}')
  assert.equal(proto.info.language.done,0)
  assert.equal({}.a,undefined)
})

test('the template can be filled in, installed and exported again',async t=>{
  const {folder:name,files} = template()
  assert.equal(name,'noctact-limba')
  assert.deepEqual(Object.keys(files),['manifest.json','texts.json','english.json'])
  const empty = JSON.parse(files['texts.json'])
  assert.deepEqual(Object.keys(empty),Object.keys(JSON.parse(files['english.json'])))
  const full = Object.fromEntries(Object.entries(empty).map(([key,value])=>[key,typeof value==='string' ? '~'+key : {one:'~'+key,other:'~'+key}]))
  const item = await readExtension(folder(t,{'manifest.json':manifest(),'texts.json':full}))
  assert.equal(item.info.language.done,item.info.language.total)
  const part = await readExtension(good(t))
  const again = template(part)
  const rest = JSON.parse(again.files['texts.json'])
  assert.equal(again.folder,'noctact-fr')
  assert.equal(rest['Limbi'],'Langues')
  assert.equal(rest['Setări'],'')
  assert.equal(rest['{count} de piese'].one,'{count} titre')
  assert.deepEqual((await readExtension(folder(t,again.files))).texts,part.texts)
})

test('a pack also translates the included extensions',async()=>{
  const match = await readExtension('extensions/match')
  publish([{id:'fr',name:'Français',texts:{'Potriviri':'Accords'}}])
  choose('fr')
  assert.equal(localize(match).name,'Accords')
  // The extension's own translation comes first.
  assert.equal(localize({...match,translations:{...match.translations,fr:{'Potriviri':'Affinités'}}}).name,'Affinités')
})

test('a saved language that is not loaded yet is kept',()=>{
  assert.equal(readOptions('{"language":"fr"}').language,'fr')
  assert.equal(readOptions('{"language":"<b>"}').language,'en')
  assert.equal(choose('fr'),'en')
})

test('un pachet dezarhivat se instalează și din directorul din jur, iar unul greșit este explicat',async t=>{
  const outer = mkdtempSync(join(tmpdir(),'noctact-zip-'))
  t.after(()=>rmSync(outer,{recursive:true,force:true}))
  const put = (path,text)=>writeFileSync(join(outer,path),text)
  await assert.rejects(readExtension(outer),/nu conține manifest\.json/)
  await assert.rejects(readExtension(join(outer,'lipsa')),/nu conține manifest\.json/)
  mkdirSync(join(outer,'tema'));mkdirSync(join(outer,'__MACOSX'))
  put('tema/manifest.json','{')
  await assert.rejects(readExtension(outer),/manifest\.json este invalid/)
  put('tema/manifest.json',JSON.stringify({apiVersion:2,kind:'theme',id:'ana.zi',name:'Zi',version:'1.0.0',description:'Culori'}))
  await assert.rejects(readExtension(outer),/Lipsește fișierul theme\.json/)
  put('tema/theme.json',JSON.stringify({base:'light',colors:{screen:'#ffd84d'}}))
  assert.equal((await readExtension(outer)).info.id,'ana.zi')
  assert.equal((await readExtension(join(outer,'tema'))).info.id,'ana.zi')
  mkdirSync(join(outer,'alta'))
  await assert.rejects(readExtension(outer),/nu conține manifest\.json/)
})
