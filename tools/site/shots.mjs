// Capturile de ecran pentru README și pagina de prezentare, făcute în aplicația reală cu biblioteca inventată.
//   node tools/site/songs.mjs <director>
//   xvfb-run -a -s "-screen 0 2000x1200x24" node tools/site/shots.mjs <director> [unde se scriu, implicit docs/images]
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { songs } from './songs.mjs'

const require = createRequire(import.meta.url), root = fileURLToPath(new URL('../../',import.meta.url))
const {catalog} = require('../../apps/desktop/catalog.cjs')
const music = resolve(process.argv[2]), images = resolve(process.argv[3]??join(root,'docs/images'))
const data = mkdtempSync(join(tmpdir(),'noctact-shots-')), port = 19444
const rest = time=>new Promise(done=>setTimeout(done,time))

function library() {
  const db = catalog(join(data,'deckforge.sqlite'))
  const rows = db.insert(songs.map(({title})=>{
    const path = join(music,title+'.mp3'), {size,mtimeMs} = statSync(path)
    return {path,size,modified:Math.trunc(mtimeMs)}
  }))
  const id = Object.fromEntries(songs.map(({title},i)=>[title,rows[i].id]))
  const ratings = {'Afterimage':3,'Low Orbit':4,'Glass Harbour':5,'Second Sun':5,'Night Ferry':4,'Undertow':5,'Meridian':4,'Last Train Home':4}
  for (const [title,stars] of Object.entries(ratings)) db.rate([id[title]],stars)
  for (const [title,slot] of [['Low Orbit',5],['Glass Harbour',4],['Second Sun',2],['Velvet Static',0],['Night Ferry',6],['Undertow',4]]) db.tag([id[title]],slot,true)
  for (const [slot,time] of [15.5,61.9,92.9,157.9].entries()) db.cue(id['Glass Harbour'],slot,time)
  for (const title of ['Night Ferry','Undertow']) for (const [slot,time] of [0,15.6,62.4,93.7,159.2].entries()) db.cue(id[title],slot,time)
  for (const [name,...titles] of [['Friday warm-up','Paper Lanterns','Copper Rain','Undertow','Glass Harbour'],['Late set','Second Sun','Signal Fire','Velvet Static','Afterimage','Meridian']])
    db.change({action:'create',name,tracks:titles.map(title=>id[title])})
  db.close()
}

async function connect() {
  let page
  for (let i=0;i<60 && !page;i++) {
    await rest(500)
    page = await fetch(`http://127.0.0.1:${port}/json`).then(reply=>reply.json()).then(list=>list.find(({url})=>url.startsWith('noctact')),()=>undefined)
  }
  const socket = new WebSocket(page.webSocketDebuggerUrl), waiting = new Map()
  await new Promise(done=>{socket.onopen = done})
  socket.onmessage = ({data})=>{
    const news = JSON.parse(data)
    waiting.get(news.id)?.(news.result)
  }
  let count = 0
  const send = (method,params={})=>new Promise(done=>{
    waiting.set(++count,done)
    socket.send(JSON.stringify({id:count,method,params}))
  })
  async function run(code) {
    const {result,exceptionDetails} = await send('Runtime.evaluate',{awaitPromise:true,returnByValue:true,userGesture:true,expression:`(async()=>{
      const rest = time=>new Promise(done=>setTimeout(done,time)), all = what=>[...document.querySelectorAll(what)]
      const until = async test=>{for (let i=0;i<250;i++) {if (test()) return; await rest(100)} throw Error('Nu a apărut: '+test)}
      const press = async what=>{const item = document.querySelector(what); if (!item) throw Error('Lipsește: '+what); item.click(); await rest(250)}
      ${code}})()`})
    if (exceptionDetails) throw Error(exceptionDetails.exception?.description)
    return result.value
  }
  return {send,run}
}

// The part of the window, when given, is drawn again at twice the size, so small letters stay sharp.
async function shot({send},name,clip) {
  const {data:picture} = await send('Page.captureScreenshot',{format:'png',...(clip && {clip:{...clip,scale:1}})})
  const png = join(data,name+'.png')
  writeFileSync(png,Buffer.from(picture,'base64'))
  spawnSync('ffmpeg',['-v','error','-y','-i',png,'-quality','88',join(images,name+'.webp')],{stdio:'inherit'})
}
const size = ({send},scale,width=1920)=>send('Emulation.setDeviceMetricsOverride',{width,height:1080,deviceScaleFactor:scale,mobile:false})
const box = ({run},what)=>run(`const {x,y,width,height} = document.querySelector(${JSON.stringify(what)}).getBoundingClientRect(); return {x,y,width,height}`)
const paint = ({run},theme)=>run(`await press('[aria-label="Settings"]'); await rest(300)
  const choice = all('select').find(item=>[...item.options].some(({value})=>value==='light')); const {set} = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value')
  set.call(choice,'${theme}'); choice.dispatchEvent(new Event('change',{bubbles:true})); await rest(200); await press('[aria-label="Close the settings"]'); await rest(500)`)

async function click({send,run},what,share) {
  const {x,y,width,height} = await box({run},what)
  for (const type of ['mousePressed','mouseReleased']) await send('Input.dispatchMouseEvent',{type,x:x+width*share,y:y+height/2,button:'left',clickCount:1})
  await rest(400)
}
async function shoot(page) {
  const {run} = page
  await size(page,1)
  await run(`localStorage.setItem('deckforge.options.v1',JSON.stringify({language:'en',theme:'dark',listen:true})); location.reload()`)
  await rest(3000)
  // Energy comes from the analysis in the background.
  await run(`await until(()=>all('.list .energyCell').length>5 && !all('.list .energyCell').some(item=>item.innerText==='—')).catch(()=>console.log('energie'))
    for (const title of ['Undertow','Meridian','Signal Fire','Last Train Home']) {const row = all('.list .trackRow').find(item=>item.innerText.includes(title)); if (row) [...row.querySelectorAll('.assign button')].find(item=>/Sidelist/.test(item.title))?.click(); await rest(80)}
    await press('button.a[aria-label="Load Glass Harbour on A"]'); await rest(1500)
    all('.list .trackRow').at(-1).scrollIntoView(); await rest(400); await press('button.b[aria-label="Load Undertow on B"]')
    document.querySelector('.list').scrollTop = 0; await rest(7000); await press('#tool8')`)
  // Close to the end of the first track, so the advice speaks about the next minute.
  await click(page,'.deck.a canvas',.74)
  await run(`await press('[aria-label="Play A"]'); await until(()=>document.querySelector('.transition')); await rest(3000)`)
  await shot(page,'mix')
  await paint(page,'light')
  await shot(page,'mix-light')
  await paint(page,'dark')
  // A narrow window, so the letters stay readable on the page.
  await size(page,2,1000)
  await rest(800)
  await shot(page,'advice',await box(page,'.transition'))
  await size(page,2)
  await rest(600)
  await run(`await press('.viewSwitch button:nth-of-type(2)'); await rest(600)`)
  await shot(page,'next',await box(page,'.sidePanel'))
  // Both tracks play, for the library and for the deck.
  await size(page,1)
  await paint(page,'light')
  await run(`await press('[aria-label="Pause A"]'); await press('button.b[aria-label="Load Night Ferry on B"]'); await rest(6000); await press('#tool0')`)
  await click(page,'.deck.a canvas',.47)
  await click(page,'.deck.b canvas',.13)
  await run(`await press('[aria-label="Play A"]'); await press('[aria-label="Play B"]'); await rest(800)
    all('.deck.b button').find(item=>item.innerText==='SYNC').click(); await rest(3000)`)
  await shot(page,'library')
  await size(page,2)
  await rest(500)
  const list = await box(page,'.list')
  await shot(page,'library-phone',{...list,width:485,height:520})
  await run(`await press('.viewSwitch button:nth-of-type(1)'); await rest(500); all('.deck.a button').find(item=>item.innerText==='LOOP').click(); await rest(300)
    all('.deck.a button').find(item=>item.innerText.trim()==='4').click(); await rest(600)`)
  await shot(page,'deck',await box(page,'.deck.a'))
}

library()
const env = {...process.env}
delete env.ELECTRON_RUN_AS_NODE
const app = spawn(require('electron'),['.','--user-data-dir='+data,'--remote-debugging-port='+port,'--ozone-platform=x11','--mute-audio','--password-store=basic'],{cwd:root,env,stdio:'ignore'})
try {await shoot(await connect())}
finally {
  app.kill('SIGKILL')
  await rest(500)
  rmSync(data,{recursive:true,force:true})
}
