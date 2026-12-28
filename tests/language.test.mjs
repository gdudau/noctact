import { test, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { used } from './helpers/texts.mjs'
import { english } from '../packages/language/en/index.mjs'
import { choose, known, languages } from '../packages/language/dictionaries.mjs'
import { current, pieces, plural, tr, use, watch } from '../packages/language/translate.mjs'
import { readOptions } from '../packages/ui/options.ts'
import { sorted } from '../packages/library/order.ts'

const require = createRequire(import.meta.url)
const { parse } = require('../packages/extension-host/manifest.cjs')
const { localize } = require('../packages/extension-host/localize.cjs')
const { approval, approved } = require('../packages/extension-host/approval.cjs')
const { resident } = require('../packages/extension-host/resident.cjs')
const { run } = require('../packages/extension-host/runner.cjs')
afterEach(()=>choose('ro'))

const slots = text=>(text.match(/\{\w+\}/g)??[]).sort()
const bundled = ['set-check','set-log','match','auto-crossfader','jellyfin','plex'].map(name=>'extensions/'+name).concat('examples/beat-clock')
const load = name=>parse(...['manifest.json','index.js'].map(file=>readFileSync(name+'/'+file,'utf8')))

test('English has every text of the interface, with the same values',()=>{
  const {found,unclear} = used()
  assert.deepEqual(unclear,[])
  assert.ok(found.size>600)
  assert.deepEqual([...found.keys()].filter(key=>!Object.hasOwn(english,key)),[],'fără traducere')
  assert.deepEqual(Object.keys(english).filter(key=>!found.has(key)),[],'traduceri nefolosite')
  for (const [key,{plural}] of found) {
    const entry = english[key]
    assert.equal(typeof entry,plural ? 'object' : 'string',key)
    const texts = plural ? [entry.one,entry.other] : [entry]
    // A plural form may leave out the count or a name, but it cannot invent values.
    for (const text of texts) if (plural) assert.ok(slots(text).every(slot=>[...slots(key),'{name}'].includes(slot)),key)
      else assert.deepEqual(slots(text),slots(key),key)
    assert.ok(texts.every(text=>text.trim() && !/[ăâîșțĂÂÎȘȚ„”]|“[^”]*$/.test(text.replace(/“[^”]*”/g,''))),key)
  }
})

test('texts, plurals and pieces follow the chosen language',()=>{
  const pieceCount = n=>plural(n,'o piesă','{count} piese','{count} de piese')
  assert.deepEqual([1,2,20,101].map(pieceCount),['o piesă','2 piese','20 de piese','101 piese'])
  choose('en')
  assert.equal(current(),'en')
  assert.deepEqual([1,2,20].map(pieceCount),['1 track','2 tracks','20 tracks'])
  assert.equal(tr('Încarcă pe deck {side}',{side:'A'}),'Load on deck A')
  assert.equal(tr('Text fără traducere {n}',{n:2}),'Text fără traducere 2')
  assert.deepEqual(pieces('Încarcă piesa pe A cu {a} sau pe B cu {b}.',{a:1,b:2}),['Load the track on A with ',1,' or on B with ',2,'.'])
  assert.equal(tr('constructor'),'constructor')
  assert.equal(tr('{a}',{a:'{b}',b:'x'}),'{b}')
  use('en',{})
  assert.equal(pieceCount(20),'20 de piese')
})

test('the language is saved, checked and announced',()=>{
  assert.equal(readOptions(null).language,'en')
  assert.equal(readOptions('{"language":"en"}').language,'en')
  assert.equal(readOptions('{"language":"__proto__"}').language,'en')
  assert.ok(known('en') && !known('xx') && !known(undefined))
  assert.deepEqual(languages().map(item=>item.id),['en','ro'])
  const seen = []
  const stop = watch(()=>seen.push(current()))
  choose('ro')
  assert.equal(choose('xx'),'en')
  stop()
  choose('ro')
  assert.deepEqual(seen,['ro','en'])
})

test('sorting follows the language',()=>{
  const names = ['Țară','Zar','Tobe'].map(name=>({name,file:{}}))
  assert.deepEqual(sorted(names,{field:'name',desc:false}).map(t=>t.name),['Tobe','Țară','Zar'])
  choose('en')
  assert.deepEqual(sorted(names,{field:'name',desc:false}).map(t=>t.name),['Țară','Tobe','Zar'])
})

test('included extensions are fully translated',()=>{
  for (const name of bundled) {
    const item = load(name)
    const {en} = item.translations
    const code = item.source.replace(/^\s*\/\/.*$/gm,'')
    const texts = [...code.matchAll(/\btr\('([^']*)'/g)].map(match=>match[1])
    const {info} = item
    const labels = [info.description,...info.commands.map(c=>c.title),...info.settings.map(s=>s.title)]
    for (const text of [...labels,...texts]) assert.ok(en[text],name+': '+text)
    for (const [key,text] of Object.entries(en)) {
      assert.deepEqual(slots(text),slots(key),key)
      assert.ok([...labels,...texts,info.name].includes(key),name+' nefolosit: '+key)
    }
    choose('en')
    assert.equal(localize(item).description,en[info.description])
    choose('ro')
    assert.equal(localize(item).description,info.description)
  }
})

test('translations of an extension are checked',()=>{
  const base = {apiVersion:2,id:'test.words',name:'Test',version:'1.0.0',description:'d',main:'index.js',permissions:[],commands:[{id:'a',title:'A'}]}
  const read = translations=>parse(JSON.stringify({...base,translations}),'function activate(){}')
  assert.deepEqual(read(undefined).translations,{})
  assert.equal(read({fr:{Test:'Essai'}}).info.name,'Test')
  for (const wrong of [[],'en',{en:[]},{en:{Test:3}},{en:{Test:' '}},{EN:{Test:'x'}},{en:{Test:'x'.repeat(501)}}])
    assert.throws(()=>read(wrong),/Traduceri invalide/)
})

test('a running extension follows the language without restarting',async()=>{
  const texts = {ro:{},en:{'Salut {name}':'Hello {name}'}}
  const shown = []
  const guest = resident(`function activate(sdk){
    let count = 0
    sdk.register('hi',()=>sdk.tr('Salut {name}',{name:'Ana'})+' '+(++count))
    sdk.on('language.change',()=>sdk.show(sdk.tr('Salut {name}',{name:'toți'})))
  }`,{texts:()=>texts[current()],shown:value=>shown.push(value)})
  try {
    assert.equal(await guest.command('hi',{}),'Salut Ana 1')
    choose('en')
    assert.equal(await guest.command('hi',{}),'Hello Ana 2')
    assert.deepEqual(shown,['Hello toți'])
  } finally {guest.stop()}
  const once = "function activate(sdk){sdk.register('hi',()=>sdk.tr('Salut {name}',{name:'Ana'}))}"
  const signal = new AbortController().signal
  assert.equal(await run(once,'hi',{},signal),'Salut Ana')
  assert.equal(await run(once,'hi',{},signal,texts.en),'Hello Ana')
})

test('an approval of an included tool survives new code, not new access',()=>{
  const item = load('extensions/match')
  const legacy = 'e579799cd0410b97d295c5acee34e5a1617e36c74bea33e4f31c1adb58417835'
  assert.ok(approved(item,true,legacy))
  assert.ok(approved(item,true,approval(item,true)))
  assert.ok(approved({...item,digest:'new code'},true,approval(item,true)))
  const more = {...item,info:{...item.info,permissions:[...item.info.permissions,'mixer:control']}}
  assert.ok(!approved(more,true,legacy) && !approved(more,true,approval(item,true)))
  assert.ok(!approved(item,true,'older') && !approved(item,true,undefined))
  // An installed extension is approved together with its code.
  assert.ok(approved(item,false,item.digest))
  assert.ok(!approved({...item,digest:'new code'},false,item.digest) && !approved(item,false,legacy))
})
