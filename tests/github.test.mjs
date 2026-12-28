import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { run } from '../tools/github.mjs'

function project(t,more={}) {
  const base = mkdtempSync(join(tmpdir(),'noctact-github-')), from = join(base,'proiect'), to = join(base,'copie')
  t.after(()=>rmSync(base,{recursive:true,force:true}))
  const put = (path,text)=>{
    const full = join(base,path)
    mkdirSync(dirname(full),{recursive:true})
    writeFileSync(full,text)
  }
  const files = {'package.json':'{"name": "noctact"}','README.md':'[a](docs/plan.md) [b](docs/limbi.md)','docs/plan.md':'x','docs/limbi.md':'x',
    'apps/main.cjs':'1','apps/node_modules/a.js':'1','apps/.env':'PAROLA=1','AGENTS.md':'x','dist/a.js':'1','release/a.rpm':'1',...more}
  for (const [path,text] of Object.entries(files)) put('proiect/'+path,text)
  const said = []
  const go = (...args)=>{
    said.length = 0
    return run([to,...args],{from,say:line=>said.push(line),home:'/home/ionescu',user:'ionescu'})
  }
  return {from,to,put,go,said,has:path=>existsSync(join(to,path)),read:path=>readFileSync(join(to,path),'utf8')}
}

test('doar fișierele alese ajung în copie, fără notițe, pachete și secrete',t=>{
  const {from,go,has,said,read} = project(t)
  symlinkSync('/etc/hostname',join(from,'apps/legat'))
  assert.equal(go('--lista'),0)
  assert.ok(!has('.'))
  assert.equal(go(),0)
  for (const path of ['package.json','README.md','docs/limbi.md','apps/main.cjs','.gitignore']) assert.ok(has(path),path)
  for (const path of ['docs/plan.md','AGENTS.md','dist','release','apps/node_modules','apps/.env','apps/legat','.git']) assert.ok(!has(path),path)
  assert.match(read('.gitignore'),/node_modules/)
  const text = said.join('\n')
  assert.match(text,/README\.md → docs\/plan\.md/)
  assert.ok(!text.includes('→ docs/limbi.md'))
  assert.match(text,/Lipsește LICENSE/)
})

test('datele personale opresc copierea și sunt arătate cu rândul lor',t=>{
  for (const [text,what] of [['a\n/home/ionescu/Muzica',/apps\/x\.md:2 .*directorului/],['de Ionescu',/utilizator/],['ion@'+'firma.ro',/e-mail/],
    ['ghp_'+'a1'.repeat(18),/cheie de acces/],['\0\0/home/ionescu/x',/directorului/]]) {
    const {go,has,said} = project(t,{'apps/x.md':text})
    assert.equal(go(),1)
    assert.ok(!has('package.json'))
    assert.match(said.join('\n'),what)
  }
  assert.equal(project(t,{'apps/x.md':'noctact@noctact.invalid ionescule /home/dj https://github.com/ionescu/noctact https://ionescu.github.io/noctact/ github:ionescu/noctact'}).go(),0)
})

test('a doua rulare păstrează ce ai schimbat în copie și nu șterge nimic',t=>{
  const {to,put,go,has,read,said} = project(t)
  go()
  put('copie/README.md','al meu')
  put('copie/.git/HEAD','x')
  put('copie/LICENSE','MIT')
  put('copie/apps/vechi.cjs','x')
  const later = new Date(Date.now()+5000)
  utimesSync(join(to,'README.md'),later,later)
  put('proiect/apps/main.cjs','2')
  assert.equal(go(),0)
  assert.equal(read('README.md'),'al meu')
  assert.equal(read('apps/main.cjs'),'2')
  assert.ok(has('.git/HEAD') && has('apps/vechi.cjs'))
  const text = said.join('\n')
  assert.match(text,/Modificate de tine[^]*README\.md[^]*Doar în copie[^]*apps\/vechi\.cjs/)
  assert.ok(!text.includes('LICENSE') && !text.includes('.git/'))
  go('--suprascrie')
  assert.match(read('README.md'),/plan/)
})

test('un director străin sau din proiect este refuzat',t=>{
  const {from,to,put,go,has} = project(t)
  put('copie/poze/a.jpg','x')
  assert.equal(go(),1)
  assert.ok(!has('package.json'))
  assert.equal(run([join(from,'copie')],{from,say() {}}),1)
  assert.equal(run([to,'--altceva'],{from,say() {}}),1)
})
