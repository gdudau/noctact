import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { dark, light } from '../packages/theme/palettes.mjs'
import { contrast, weak } from '../packages/theme/contrast.mjs'

const server = await createServer({
  configFile:false,
  server:{middlewareMode:true,hmr:false,watch:null,ws:false},
  optimizeDeps:{noDiscovery:true}
})
after(()=>server.close())

async function component(name) {
  const ui = await server.ssrLoadModule('/packages/ui/'+name+'.tsx')
  return props=>renderToStaticMarkup(createElement(ui[name],props))
}

test('Biblioteca marchează independent fiecare deck încărcat',async()=>{
  const row = await component('TrackRow')
  const track = {id:'42',name:'Piesă & test',duration:181,file:{size:1024}}
  for (const sides of ['','A','B','AB']) {
    const loaded = ['A','B'].map(side=>sides.includes(side) ? {...track} : undefined)
    const html = row({upkeep:{},track,loaded,lists:[],number:1,active:0})
    assert.ok(html.includes('data-loaded="'+sides+'"'))
    assert.equal(html.match(/data-current="true"/g)?.length??0,sides.length)
    assert.match(html,/3:01/)
    assert.match(html,/Încarcă Piesă &amp; test pe B/)
  }
})

test('un fișier lipsă este marcat și nu se încarcă, iar rândul nu are listă nativă',async()=>{
  const row = await component('TrackRow')
  const track = {id:'1',name:'Pierdută',missing:true,file:{size:1}}
  const html = row({upkeep:{},track,loaded:[],lists:[{id:1,name:'Club',tracks:[]}],number:1,active:0})
  assert.match(html,/data-missing="true"/)
  assert.doesNotMatch(html,/<select/)
  assert.match(html,/aria-label="Acțiuni pentru Pierdută"/)
  const away = row({track:{...track,source:'jellyfin',away:'gone'},upkeep:{},loaded:[],lists:[],number:1,active:0})
  assert.match(away,/nu mai există pe jellyfin/)
  assert.match(away,/title="Rating, etichete, playlist și tonalitate"/)
  assert.equal(away.match(/disabled=""/g).length,3)
  const {assignSelection} = await server.ssrLoadModule('/packages/ui/useSelection.ts')
  assert.match(assignSelection(0,track,()=>false,()=>assert.fail('încărcată')),/Localizează/)
})

test('Platanul indică progresul și tratează durata necunoscută',async()=>{
  const platter = await component('Platter')
  const html = platter({id:'B',duration:120,time:30,playing:true})
  assert.match(html,/stroke-dasharray="0.25 1"/)
  assert.match(html,/25%/)
  const empty = platter({id:'A',duration:0,time:0,playing:false})
  assert.match(empty,/DECK A/)
  assert.doesNotMatch(empty,/NaN|Infinity/)
})

test('Mixerul expune 12 reglaje de ton, două GAIN, două volume și crossfaderul',async()=>{
  const mixer = await component('Mixer')
  const html = mixer({engine:{channels:[{},{}],glide:{stop(){}}},gains:{values:[-4.5,0],neutral:[-4.5,0]},outputs:{state:'off',listening:[true,false]}})
  assert.match(html,/aria-pressed="true" aria-label="Preascultă A în căști"/)
  assert.equal(html.match(/type="range"/g).length,17)
  assert.ok(html.includes('aria-valuetext="-4.5 dB"'))
  for (const label of ['Gain A','Gain B','Volum A','Volum B','Crossfader','Filtru A','Filtru B','EQ 10 kHz A','EQ 100 Hz B']) {
    assert.ok(html.includes('aria-label="'+label+'"'))
  }
})

test('temele incluse au aceleași culori și texte cu contrast de cel puțin 4,5 la 1',()=>{
  assert.deepEqual(Object.keys(light).sort(),Object.keys(dark).sort())
  for (const colors of [dark,light]) {
    assert.deepEqual(weak(colors),[])
    assert.ok(contrast('#ffffff',colors.danger)>=4.5)
  }
})

test('stilurile folosesc doar culori care există în temă',()=>{
  const sheets = readdirSync('packages',{recursive:true}).filter(name=>name.endsWith('.css')).map(name=>readFileSync('packages/'+name,'utf8')).join('\n')
  const own = new Set([...sheets.matchAll(/(--[\w-]+)\s*:/g)].map(([,name])=>name))
  const missing = [...sheets.matchAll(/var\((--[\w-]+)(?=\))/g)].map(([,name])=>name)
    .filter(name=>!own.has(name) && !Object.hasOwn(dark,name.slice(2)) && !['--pad','--tag'].includes(name))
  assert.deepEqual([...new Set(missing)],[])
})

test('tabelul afișează BPM și tonalitate, cu marcaj pentru date absente',async()=>{
  const row = await component('TrackRow')
  const track = {id:'1',file:{size:1024},name:'Test'}
  const props = {upkeep:{},lists:[],loaded:[],active:0,number:1}
  const html = row({...props,track:{...track,bpm:123.45,musicalKey:'Am'}})
  assert.match(html,/tempoCell">123.5</)
  assert.match(html,/keyCell" title="Am">Am</)
  assert.match(row({...props,track}),/tempoCell">—</)
  assert.equal(row({...props,track:{...track,rating:3}}).match(/<i data-on="true"/g).length,3)
})

test('Setări include tastatura vizuală și comenzile FX pe ambele canale',async()=>{
  const {Controllers} = await server.ssrLoadModule('/packages/keyboard/Controllers.tsx')
  const html = renderToStaticMarkup(createElement(Controllers,{profiles:{},playlist:{id:5,name:'Club'}}))
  assert.match(html,/class="Numpad1"/)
  assert.match(html,/class="Digit1"/)
  for (const code of ["BracketLeft","BracketRight","Mcenter","McutA","McutB","Aload","Bload"]) assert.ok(html.includes(code))
  assert.match(html,/Playlist · Club/)
  for (const fx of ['Echo','Reverb','Delay','Flanger']) {
    for (const id of ['A','B']) assert.ok(html.includes('value="'+id+fx+'"'))
  }
})

test('setările includ șase secțiuni și opțiunile generale',async()=>{
  const {Settings} = await server.ssrLoadModule('/packages/keyboard/Settings.tsx')
  const {readOptions} = await server.ssrLoadModule('/packages/ui/options.ts')
  const options = readOptions('{"step":-1,"compact":true}')
  assert.equal(options.step,5)
  assert.equal(options.protect,true)
  assert.equal(options.compact,true)
  const html = renderToStaticMarkup(createElement(Settings,{profiles:{},preferences:{options},sessions:[{id:'jellyfin',provider:'jellyfin',title:'Jellyfin',name:'Jellyfin'}]}))
  for (const name of ['Generale','Audio','Jellyfin','Extensii','Tutoriale','Controlere','Pasul crossfaderului']) assert.ok(html.includes(name))
})

test('tutorialele urmăresc tastele personalizate din profil',async()=>{
  const {Tutorials} = await server.ssrLoadModule('/packages/ui/Tutorials.tsx')
  const {Keymap} = await server.ssrLoadModule('/packages/keyboard/useKeys.ts')
  const value = {full:true,keys:{KeyZ:'Aload',Numpad0:'Mcenter'}}
  const html = renderToStaticMarkup(createElement(Keymap.Provider,{value},createElement(Tutorials)))
  assert.match(html,/<kbd>Z<\/kbd>/)
  assert.match(html,/<kbd>N0<\/kbd>/)
})

test('încărcarea din tastatură necesită selecție și respectă protecția fiecărui deck',async()=>{
  const {assignSelection} = await server.ssrLoadModule('/packages/ui/useSelection.ts')
  const track = {id:'test'}
  const loaded = []
  const load = (side,t)=>loaded.push([side,t.id])
  const blocked = side=>side===0
  assert.match(assignSelection(1,undefined,blocked,load),/Selectează/)
  assert.match(assignSelection(0,track,blocked,load),/Deck A/)
  assert.equal(loaded.length,0)
  assert.equal(assignSelection(1,track,blocked,load),'')
  assert.equal(assignSelection(0,track,()=>false,load),'')
  assert.deepEqual(loaded,[[1,'test'],[0,'test']])
})

test('panoul bibliotecii are nouă file, zece pe calculator, și afișează doar playlisturile potrivite',async t=>{
  const {Panel} = await server.ssrLoadModule('/packages/library/Panel.tsx')
  const track={id:'a',name:'Set 1',file:{size:1000}}
  const lists=[{id:1,name:'Club',tracks:['a']},{id:2,name:'Lounge',tracks:['b']}]
  const draw=()=>renderToStaticMarkup(createElement(Panel,{automix:{on:true},panel:{tab:5,open:true},upkeep:{},track,lists,
    online:[],find:()=>undefined,master:{context:{createGain:()=>({})}}}))
  const html=draw()
  assert.equal(html.match(/role="tab"/g)?.length,9)
  const before=globalThis.window
  t.after(()=>{if (before) globalThis.window=before; else delete globalThis.window})
  globalThis.window={deckforge:{checkup(){}}}
  assert.equal(draw().match(/role="tab"/g)?.length,10)
  assert.ok(html.includes('Club'))
  assert.ok(!html.includes('Lounge'))
  assert.ok(html.includes('Metadate'))
  assert.match(html,/title="AutoMix este pornit"/)
})

test('salvarea notelor separă piesa și playlistul cu același ID',async t=>{
  const {Notes,storeNote}=await server.ssrLoadModule('/packages/library/Notes.tsx')
  const storage=new Map()
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    setItem:(key,value)=>storage.set(key,value),getItem:key=>storage.get(key),removeItem:key=>storage.delete(key)
  }})
  t.after(()=>{
    if (original) Object.defineProperty(globalThis,'localStorage',original)
    else delete globalThis.localStorage
  })
  const a='deckforge.notes.v1.track:1',b='deckforge.notes.v1.playlist:1'
  storeNote(localStorage,a,'Intrare la 0:32')
  storeNote(localStorage,b,'Set scurt')
  const read=()=>renderToStaticMarkup(createElement(Notes,{
    track:{id:'1',name:'Test'},playlist:{id:1,name:'Club'}
  }))
  assert.ok(read().includes('Intrare la 0:32'))
  assert.ok(read().includes('Set scurt'))
  storeNote(localStorage,a,'')
  assert.ok(!read().includes('Intrare la 0:32'))
  assert.ok(read().includes('Set scurt'))
})

test('setările arată versiunea din package.json',async()=>{
  const {Settings} = await server.ssrLoadModule('/packages/keyboard/Settings.tsx')
  const {readOptions} = await server.ssrLoadModule('/packages/ui/options.ts')
  const {version} = JSON.parse(readFileSync('package.json','utf8'))
  const html = renderToStaticMarkup(createElement(Settings,{profiles:{},preferences:{options:readOptions(null)},sessions:[]}))
  assert.ok(html.includes('NOCTACT '+version))
})
