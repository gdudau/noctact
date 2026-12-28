import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { crc32, deflateRawSync } from 'node:zlib'

const require = createRequire(import.meta.url)
const { readExtension, parse } = require('../packages/extension-host/manifest.cjs')
const { toolTemplate } = require('../packages/extension-host/toolPack.cjs')

// A small archive writer. lie changes the declared size and flags marks a password.
function zip(files,{stored=false,flags=0,lie}={}) {
  const parts = [], list = []
  let at = 0
  for (const [name,text] of Object.entries(files)) {
    const raw = Buffer.from(text), body = stored ? raw : deflateRawSync(raw), title = Buffer.from(name)
    const head = Buffer.alloc(30), row = Buffer.alloc(46)
    head.writeUInt32LE(0x04034b50);head.writeUInt16LE(title.length,26)
    row.writeUInt32LE(0x02014b50);row.writeUInt16LE(flags,8);row.writeUInt16LE(stored ? 0 : 8,10);row.writeUInt32LE(crc32(raw),16)
    row.writeUInt32LE(body.length,20);row.writeUInt32LE(lie??raw.length,24);row.writeUInt16LE(title.length,28);row.writeUInt32LE(at,42)
    parts.push(head,title,body);list.push(row,title)
    at += 30+title.length+body.length
  }
  const end = Buffer.alloc(22), table = Buffer.concat(list)
  end.writeUInt32LE(0x06054b50);end.writeUInt16LE(list.length/2,8);end.writeUInt16LE(list.length/2,10);end.writeUInt32LE(table.length,12);end.writeUInt32LE(at,16)
  return Buffer.concat([...parts,table,end])
}
const manifest = JSON.stringify({apiVersion:2,kind:'theme',id:'ana.zi',name:'Zi',version:'1.0.0',description:'Culori'})
const theme = JSON.stringify({base:'light',colors:{screen:'#ffd84d'}})
function from(t) {
  const dir = mkdtempSync(join(tmpdir(),'noctact-zip-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  return data=>{
    writeFileSync(join(dir,'pachet.zip'),data)
    return readExtension(join(dir,'pachet.zip'))
  }
}

test('un pachet se instalează direct din ZIP, oricum a fost arhivat',async t=>{
  const read = from(t)
  for (const data of [
    zip({'manifest.json':manifest,'theme.json':theme}),
    zip({'manifest.json':manifest,'theme.json':theme},{stored:true}),
    zip({'tema/manifest.json':manifest,'tema/theme.json':theme,'__MACOSX/tema/manifest.json':'x','tema/poza.png':'x'}),
    zip({'tema\\manifest.json':manifest,'tema\\theme.json':theme})
  ]) assert.equal((await read(data)).info.id,'ana.zi')
})
test('o arhivă greșită este refuzată cu o explicație',async t=>{
  const read = from(t), good = zip({'manifest.json':manifest,'theme.json':theme})
  await assert.rejects(read(Buffer.from('nu este o arhivă')),/deteriorată/)
  await assert.rejects(read(Buffer.alloc(0)),/deteriorată/)
  await assert.rejects(read(good.subarray(20)),/deteriorată/)
  const broken = Buffer.from(good)
  broken[50] ^= 255
  await assert.rejects(read(broken),/deteriorată/)
  await assert.rejects(read(zip({'muzica.txt':'x'})),/nu conține un singur pachet/)
  await assert.rejects(read(zip({'a/manifest.json':manifest,'b/manifest.json':manifest})),/nu conține un singur pachet/)
  await assert.rejects(read(zip({'manifest.json':manifest})),/Lipsește fișierul theme\.json/)
  await assert.rejects(read(zip({'manifest.json':manifest,'theme.json':theme},{flags:1})),/parolă/)
})
test('o arhivă care se umflă la despachetare este oprită',async t=>{
  const read = from(t), bomb = ' '.repeat(4*2**20)
  await assert.rejects(read(zip({'manifest.json':bomb})),/prea mare/)
  await assert.rejects(read(zip({'manifest.json':bomb},{lie:100})),/deteriorată/)
})
test('modelul de extensie este un pachet valid, iar comanda lui răspunde',async ()=>{
  const {folder,files} = toolTemplate()
  assert.equal(folder,'noctact-extensie')
  assert.match(files['sdk.d.ts'],/DeckForge2/)
  const {info,source} = parse(files['manifest.json'],files['index.js'])
  assert.deepEqual([info.kind,info.permissions,info.commands.length],['tool',['decks:read','decks:track'],1])
  const handlers = {}
  new Function(source+';return activate')()({register:(name,handler)=>{handlers[name] = handler}})
  const decks = [{bpm:124,track:{title:'Glass Harbour'}},{bpm:null,track:null}]
  assert.deepEqual(handlers.now({decks,settings:{tempo:true}}).items,[{text:'A · Glass Harbour',detail:'124.0 BPM'},{text:'B · Deck gol',detail:''}])
})
