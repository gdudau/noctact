import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { manager } from '../packages/extension-host/manager.cjs'
import { parse } from '../packages/extension-host/manifest.cjs'
import { result } from '../packages/extension-host/result.cjs'

const server = await createServer({server:{middlewareMode:true},appType:'custom',logLevel:'error'})
after(()=>server.close())

const settings = [
  {id:'reach',type:'number',title:'Interval',min:1,max:12,value:6},
  {id:'mode',type:'choice',title:'Mod',options:[{value:'a',title:'Unu'},{value:'b',title:'Doi'}],value:'a'},
  {id:'on',type:'toggle',title:'Pornit',value:true},
  {id:'name',type:'text',title:'Nume',value:''}
]
const manifest = patch=>JSON.stringify({apiVersion:2,id:'demo.test',name:'Test',description:'Test',version:'1.0.0',
  main:'index.js',permissions:['mixer:read'],events:['mixer.change'],settings,commands:[{id:'get',title:'Get'}],...patch})
const code = `function activate(sdk){
  let heard='-'
  sdk.on('settings.change',(values,context)=>{heard=JSON.stringify([values.reach,Object.keys(context)])})
  sdk.register('get',context=>heard+JSON.stringify(context.settings))
}`
const state = {decks:[{},{}],mixer:{crossfader:0,volumes:[1,1],master:1}}

function open(t) {
  const folder = mkdtempSync(join(tmpdir(),'dga161-'))
  const hosts = []
  const start = (patch,source=code)=>{
    const host = manager(join(folder,'e.sqlite'),[parse(manifest(patch),source)],{stats:()=>({}),tracks:()=>[]})
    hosts.push(host)
    return host
  }
  t.after(()=>{hosts.at(-1).close();rmSync(folder,{recursive:true,force:true})})
  return start
}

test('manifestul acceptă doar setări complete, cu valori implicite potrivite',()=>{
  assert.equal(parse(manifest(),'x').info.settings.length,4)
  const [number,choice] = settings
  for (const wrong of [{...number,value:20},{...number,min:12},{...number,id:'__proto__'},{...number,type:'constructor'},
    {...choice,value:'c'},{...choice,options:[choice.options[0]]},{...settings[2],value:'da'},{...settings[3],title:''},null])
    assert.throws(()=>parse(manifest({settings:[wrong]}),'x'),/Setare/)
  assert.throws(()=>parse(manifest({settings:[number,number]}),'x'),/duplicate/)
})

test('setările se validează, ajung la extensie și rămân după repornire',async t=>{
  const start = open(t)
  const host = start()
  host.change('demo.test','enable')
  for (const [key,value] of [['reach',13],['reach','6'],['mode','c'],['on',1],['name','x'.repeat(201)],['lipsă',1]])
    assert.throws(()=>host.configure('demo.test',key,value),/nepotrivită/)
  const [item] = host.configure('demo.test','reach',9)
  assert.equal(item.settings[0].value,9)
  const {text} = await host.execute('demo.test','get',state)
  assert.equal(text,'[9,["settings"]]{"reach":9,"mode":"a","on":true,"name":""}')
  host.close()
  // An update that narrows the range falls back to its own default.
  const again = start({settings:[{...settings[0],max:8},...settings.slice(1)]})
  assert.equal(again.list()[0].settings[0].value,6)
  again.close()
  assert.equal(start().list()[0].settings[0].value,9)
})

test('rezultatele sunt verificate și cer permisiunile lor',()=>{
  const info = {permissions:['tracks:offer','file:save'],commands:[{id:'get'}]}
  assert.deepEqual(result('Text',info),{text:'Text',items:[],actions:[]})
  for (const empty of ['',{},{items:[]}]) assert.equal(result(empty,info),null)
  const full = {text:'T',html:'<b>',items:[{text:'Piesă',track:'7',onclick:'x'}],
    actions:[{title:'Din nou',command:'get'},{title:'Salvează',save:{name:'../a/b.exe',text:'x'}}]}
  assert.deepEqual(result(full,info),{text:'T',items:[{text:'Piesă',detail:'',track:'7'}],
    actions:[{title:'Din nou',command:'get'},{title:'Salvează',save:{name:'-a-b.exe.txt',text:'x'}}]})
  assert.throws(()=>result(full,{...info,permissions:['file:save']}),/tracks:offer/)
  assert.throws(()=>result(full,{...info,permissions:['tracks:offer']}),/file:save/)
  for (const wrong of [5,null,{text:5},{text:'x'.repeat(4097)},{items:'x'},{items:Array(51).fill({text:'a'})},{items:[{}]},
    {actions:[{title:'x',command:'alta'}]},{actions:[{title:'x'}]},{actions:[{title:'x',command:'get',save:{name:'a',text:''}}]},
    {actions:[{title:'x',save:{name:'a.txt',text:'x'.repeat(65537)}}]}]) assert.throws(()=>result(wrong,info),/Rezultat invalid/)
})

test('salvarea cere extensie activă și permisiune',t=>{
  const start = open(t)
  const file = {name:'Set.csv',text:'a'}
  const host = start()
  assert.throws(()=>host.prepare('demo.test',file),/activată/)
  host.change('demo.test','enable')
  assert.throws(()=>host.prepare('demo.test',file),/file:save/)
  host.close()
  const allowed = start({permissions:['mixer:read','file:save']})
  assert.throws(()=>allowed.prepare('demo.test',file),/activată/)
  allowed.change('demo.test','enable')
  assert.deepEqual(allowed.prepare('demo.test',file),file)
})

test('un afișaj invalid oprește extensia și spune de ce',async t=>{
  const host = open(t)({},`function activate(sdk){
    sdk.register('get',()=>{sdk.show({items:[{text:'a',track:'1'}]});return 'x'})
  }`)
  host.change('demo.test','enable')
  await assert.rejects(host.execute('demo.test','get',state),/tracks:offer/)
  assert.match(host.list()[0].problem,/tracks:offer/)
})

test('rezultatul desenează butoane doar pentru piesele din bibliotecă',async()=>{
  const {Outcome} = await server.ssrLoadModule('/packages/extension-client/Outcome.tsx')
  const track = {id:'1',name:'Unu'}
  const shown = {text:'<b>T</b>',items:[{text:'Unu',detail:'',track:'1'},{text:'Doi',detail:'',track:'2'},{text:'Trei',detail:''}],actions:[]}
  const html = renderToStaticMarkup(createElement(Outcome,{shown,offer:{tracks:[track],queue:[track]}}))
  assert.equal(html.match(/Încarcă pe/g).length,2)
  assert.equal(html.match(/Nu mai este/g).length,1)
  assert.ok(html.includes('Este în Sidelist') && html.includes('&lt;b&gt;'))
})

test('butoanele de încărcare arată deck-ul blocat și rămân apăsabile',async()=>{
  const {Held,LoadButtons} = await server.ssrLoadModule('/packages/library/LoadButtons.tsx')
  const draw = (held,track={id:'1',name:'X'})=>renderToStaticMarkup(createElement(Held.Provider,{value:held},
    createElement(LoadButtons,{track,load() {},loaded:'A'}))).match(/<button[^>]*>/g)
  const [a,b] = draw([false,true])
  assert.match(a,/data-current="true" data-held="false"/)
  assert.ok(!a.includes('aria-disabled'))
  assert.match(b,/data-held="true" aria-disabled="true"/)
  assert.match(b,/title="[^"]*(redă o piesă|is playing)/)
  assert.ok(!/ disabled=/.test(b))
  assert.ok(draw([false,false],{id:'1',name:'X',away:'offline'}).every(button=>/ disabled=/.test(button)))
})

test('un pachet arată numele, versiunea și starea, iar detaliile stau închise până la o problemă',async()=>{
  const {Row} = await server.ssrLoadModule('/packages/extension-client/Row.tsx')
  const draw = urgent=>renderToStaticMarkup(createElement(Row,{id:'x',name:'Set Check',version:'1.2.0',status:'Activată',on:true,urgent},'detalii'))
  assert.match(draw(false),/<summary>.*Set Check.*v1\.2\.0.*Activată.*<\/summary>/)
  assert.ok(!/<details[^>]* open/.test(draw(false)))
  assert.match(draw(true),/<details[^>]* open/)
})
