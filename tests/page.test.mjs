import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {runInNewContext} from 'node:vm'
import {home,empty,page} from '../apps/desktop/page.cjs'
import {read,write} from '../apps/desktop/settle.cjs'
import {drawn} from '../packages/library/rows.ts'
import {complete,join as add,nothing} from '../packages/connections/pages.ts'

test('interfața primește doar fișierele ei',async t=>{
  const root=mkdtempSync(join(tmpdir(),'noctact-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  mkdirSync(join(root,'dist/assets'),{recursive:true})
  writeFileSync(join(root,'dist/index.html'),'acasă')
  writeFileSync(join(root,'dist/assets/a-1.js'),'1')
  writeFileSync(join(root,'secret.json'),'{}')
  const open=page(join(root,'dist'))
  const get=async(url,options)=>open({url,method:'GET',...options})
  assert.equal(await (await get(home)).text(),'acasă')
  assert.equal((await get('noctact://app/assets/a-1.js')).headers.get('content-type'),'text/javascript')
  assert.equal((await get(empty)).status,200)
  for (const url of ['noctact://app/../secret.json','noctact://app/%2e%2e/secret.json','noctact://app/..%2fsecret.json',
    'noctact://app/assets/..%5c..%5csecret.json','noctact://altul/index.html','noctact://app/','noctact://app/lipsa.js','noctact://app//etc/passwd'])
    assert.equal((await get(url)).status,404,url)
  assert.equal((await get(home,{method:'POST'})).status,404)
})

test('setările trec la noua adresă fără să le înlocuiască pe cele mai noi',()=>{
  const store=data=>({localStorage:Object.assign(Object.create({
    getItem(key) {return this[key]??null},setItem(key,value) {this[key]=value}}),data)})
  const kept=runInNewContext(read,store({a:'1',b:'</script>"'}))
  const target=store({a:'nou'})
  runInNewContext(write(JSON.parse(kept)),target)
  assert.deepEqual({...target.localStorage},{a:'nou',b:'</script>"'})
})

test('se desenează doar rândurile din preajma ecranului',()=>{
  assert.deepEqual(drawn(0,320,32,5000),{from:0,to:24})
  const {from,to}=drawn(64000,320,32,5000)
  assert.ok(from<=1988 && from>1970 && to>=2010 && to<2040)
  assert.deepEqual(drawn(64000,320,32,10),{from:10,to:10})
  assert.deepEqual(drawn(0,320,32,0),{from:0,to:0})
})

test('paginile se adună fără dubluri și se opresc la capăt',()=>{
  const items=(...ids)=>ids.map(id=>({id}))
  let list=add(nothing('k'),items('a','b'),150)
  assert.equal(complete(list),false)
  list=add(list,items('b','c','c'),150)
  assert.deepEqual(list.tracks.map(({id})=>id),['a','b','c'])
  assert.equal(complete(list),true)
  assert.equal(complete(nothing('k')),false)
  assert.equal(complete(add(nothing('k'),[],0)),true)
})
