// Biblioteca inventată din capturile de ecran: piese sintetice, cu nume, tonalități și coperte care nu există.
//   node tools/site/songs.mjs <director>
import { spawn } from 'node:child_process'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const rate = 44100
const teal = [74,230,207], sun = [245,196,81], rose = [232,71,106], violet = [123,91,214], peach = [255,152,100], night = [17,24,39], snow = [240,244,248]

// Titlu, artist, BPM, tonalitate, măsuri, desen și culorile lui.
export const songs = [
  ['Afterimage','Halden & Roe',130,'G',136,'ring',teal,sun,night],
  ['Copper Rain','Halden & Roe',122,'Dm',136,'half',night,rose,peach],
  ['Marble Arcade','Isla North',121,'F',136,'half',night,violet,snow],
  ['Paper Lanterns','Isla North',120,'Gm',136,'lines',teal,night,rose],
  ['Last Train Home','Kestrel Line',124,'Am',136,'target',rose,night,snow],
  ['Low Orbit','Kestrel Line',174,'Am',136,'lines',violet,night,teal],
  ['Glass Harbour','Mira Vant',124,'Am',136,'ring',sun,rose,teal],
  ['Second Sun','Mira Vant',126,'C',136,'target',night,rose,snow],
  ['Blue Hour Drive','Ondine Kay',118,'Cm',136,'diamond',rose,violet,peach],
  ['Velvet Static','Ondine Kay',128,'Bm',136,'diamond',violet,rose,peach],
  ['Night Ferry','Ostrov',124,'Em',136,'lines',peach,night,sun],
  ['Undertow','Ostrov',123,'Am',136,'half',teal,snow,peach],
  ['Meridian','Tovar',125,'Em',136,'ring',peach,sun,rose],
  ['Signal Fire','Tovar',126,'Em',136,'target',sun,night,rose]
].map(([title,artist,bpm,key,bars,shape,...colours])=>({title,artist,bpm,key,bars,shape,colours}))

function cover({shape,colours:[ground,main,accent]}) {
  const size = 300, data = Buffer.alloc(size*size*3)
  for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
    const u = x/size-.5, v = y/size-.5, far = Math.hypot(u,v)
    let colour = ground
    if (shape==='ring') colour = far<.17 ? accent : far<.31 ? main : ground
    if (shape==='half') colour = Math.abs(u*.6+v+.02)<.012 && far<.4 ? accent : Math.hypot(u,v+.05)<.3 ? main : ground
    if (shape==='lines') colour = Math.hypot(u-.05,v+.03)<.14 ? accent : (u+v*.7+1)%.19<.09 ? main : ground
    if (shape==='target') colour = far<.06 ? main : Math.floor(far/.065)%2 ? (u>0 ? accent : ground===night ? main : ground) : night
    if (shape==='diamond') colour = Math.abs(u)+Math.abs(v)<.15 ? accent : Math.abs(u)+Math.abs(v)<.34 ? main : ground
    data.set(colour,(y*size+x)*3)
  }
  return Buffer.concat([Buffer.from(`P6\n${size} ${size}\n255\n`),data])
}

const roots = {C:0,Cm:0,Dm:2,Em:4,F:5,G:7,Gm:7,Am:9,Bm:11}
const note = step=>55*2**((step-9)/12)
const camelot = {C:'8B',Cm:'5A',Dm:'7A',Em:'9A',F:'7B',G:'9B',Gm:'6A',Am:'8A',Bm:'10A'}
// Părțile piesei, în fracțiuni din lungime: tobe, bas, acorduri, melodie.
const plan = [[0,.06,1,0,0,0],[.06,.24,1,1,0,1],[.24,.36,0,0,1,1],[.36,.6,1,1,1,1],[.6,.7,0,0,1,0],[.7,.94,1,1,1,1],[.94,1,1,0,0,0]]

function sound({bpm,key,bars},seed) {
  const beat = 60/bpm*rate, whole = Math.round(bars*4*beat), out = new Float32Array(whole)
  const root = roots[key], minor = key.endsWith('m'), chords = minor ? [0,-4,3,-2] : [0,-5,-3,5]
  let state = seed*7919+1
  const random = ()=>(state = state*16807%2147483647)/2147483647
  const tune = Array.from({length:16},()=>[0,3,5,7,10,12][Math.floor(random()*6)])
  for (let i=0;i<whole;i++) {
    const t = i/rate, count = i/beat, bar = Math.floor(count/4), inside = count%1, after = inside*beat/rate
    const part = plan.find(([,to])=>i/whole<to)??plan.at(-1), [,,drums,bass,pad,lead] = part
    const chord = root+chords[Math.floor(bar/2)%4]
    let value = 0
    if (drums) {
      value += .75*Math.sin(2*Math.PI*(48*after+9*(1-Math.exp(-after*28))))*Math.exp(-after*9)
      const half = (count+.5)%1*beat/rate
      value += .13*(random()*2-1)*Math.exp(-half*45)
      if (Math.floor(count)%2) value += .2*(random()*2-1)*Math.exp(-after*20)
    }
    if (bass) value += .3*Math.sin(2*Math.PI*note(chord)*t+.8*Math.sin(2*Math.PI*note(chord)*t))*Math.min(1,inside*3)
    if (pad) for (const step of minor ? [12,15,19] : [12,16,19]) value += .07*Math.sin(2*Math.PI*note(chord+step+12)*t)
    if (lead) {
      const eighth = count*2, past = eighth%1*beat/2/rate
      value += .16*Math.sin(2*Math.PI*note(root+24+tune[Math.floor(eighth)%16])*t)*Math.exp(-past*9)
    }
    out[i] = Math.tanh(value*1.1)*.8
  }
  return out
}

function write(folder,song,seed) {
  const {title,artist,bpm,key} = song, art = join(folder,title+'.ppm'), data = sound(song,seed)
  writeFileSync(art,cover(song))
  return new Promise((done,fail)=>{
    const child = spawn('ffmpeg',['-v','error','-y','-f','f32le','-ar',String(rate),'-ac','1','-i','pipe:0','-i',art,'-map','0:a','-map','1:v',
      '-b:a','192k','-ac','2','-c:v','mjpeg','-pix_fmt','yuvj420p','-disposition:v','attached_pic','-id3v2_version','3',
      '-metadata','title='+title,'-metadata','artist='+artist,'-metadata','TBPM='+bpm,'-metadata','TKEY='+camelot[key],join(folder,title+'.mp3')],{stdio:['pipe','inherit','inherit']})
    child.on('error',fail)
    child.on('close',code=>{
      rmSync(art,{force:true})
      if (code) fail(Error(title))
      else done()
    })
    child.stdin.end(Buffer.from(data.buffer))
  })
}

// Patru procese deodată: fiecare face a patra parte din piese.
const workers = 4
const share = part=>new Promise((done,fail)=>spawn(process.execPath,[fileURLToPath(import.meta.url),process.argv[2],String(part)],{stdio:'inherit'})
  .on('error',fail).on('close',code=>code ? fail(Error('Piesele nu au putut fi făcute.')) : done()))

if (process.argv[1]===fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) throw Error('Scrie directorul în care să pun piesele.')
  const folder = resolve(process.argv[2]), part = process.argv[3]
  mkdirSync(folder,{recursive:true})
  if (part===undefined) {
    await Promise.all(Array.from({length:workers},(_,i)=>share(i)))
    console.log(songs.length+' piese în '+folder)
  } else for (const [i,song] of songs.entries()) if (i%workers===Number(part)) await write(folder,song,i+1)
}
