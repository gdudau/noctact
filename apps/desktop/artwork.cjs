const {createHash} = require('node:crypto')
const {mkdirSync} = require('node:fs')
const {readFile,rename,stat,writeFile} = require('node:fs/promises')
const {join} = require('node:path')
const {picture} = require('../../packages/connections/pictures.cjs')

const search = 'https://api.deezer.com/search/'
const day = 86400000
// An album that was not found may appear later.
const forgotten = 30*day
const gap = 300
const most = 80
const pauses = [2000,6000]

const plain = text=>String(text??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()
// Notes in brackets, such as (Extended Mix) or [Remastered], hide a title from the search.
const short = text=>String(text??'').replace(/\([^)]*\)|\[[^\]]*\]/g,' ').replace(/["\s]+/g,' ').trim().slice(0,120)

// Files without tags are often called "Artist - Title".
function subject({artist,album,title}) {
  if (!artist && title?.includes(' - ')) [artist,title] = title.split(' - ')
  const about = {artist:short(artist?.split(/ · |;/)[0]),album:short(album),title:short(title)}
  return about.artist && (about.album || about.title) ? about : undefined
}
const same = (a,b)=>!!a && !!b && (a===b || a.startsWith(b+' ') || b.startsWith(a+' '))

// The answer must be about the same artist. A wrong cover is worse than none.
function choose(items,about) {
  const own = (Array.isArray(items) ? items : []).filter(item=>same(plain(item.artist?.name),plain(about.artist)))
  const album = item=>item.album??item
  const exact = own.find(item=>same(plain(album(item).title),plain(about.album)))
  const track = own.find(item=>item.album && same(plain(short(item.title)),plain(about.title)))
  const address = album(exact??(about.title && track)??{}).cover_medium
  try {
    const url = new URL(address)
    if (url.protocol==='https:' && url.hostname.endsWith('.dzcdn.net')) return url.href
  } catch { /* There is no picture. */ }
}

// Covers from the internet, only after the person has allowed them. Everything found stays on the disk.
function createArtwork(folder,{fetch=globalThis.fetch,wait=ms=>new Promise(go=>setTimeout(go,ms)),now=Date.now}={}) {
  mkdirSync(folder,{recursive:true})
  const jobs = new Map(), line = []
  let busy = false
  async function ask(url) {
    for (const pause of [...pauses,0]) {
      const response = await fetch(url,{signal:AbortSignal.timeout(15000),headers:{Accept:'application/json'},credentials:'omit'})
      const data = response.ok ? await response.json() : void await response.body?.cancel()
      // Too many questions are refused with an ordinary answer that holds an error.
      if (data && !data.error) return data.data
      if (pause) await wait(pause)
    }
    throw Error('busy')
  }
  async function find(about) {
    const query = (kind,q)=>ask(search+kind+'?'+new URLSearchParams({q,limit:'10'}))
    let address
    if (about.album) address = choose(await query('album',about.artist+' '+about.album),{...about,title:''})
    if (!address && about.title) address = choose(await query('track','artist:"'+about.artist+'" track:"'+about.title+'"'),about)
    if (address) return picture(await fetch(address,{signal:AbortSignal.timeout(15000),credentials:'omit'}))
  }
  async function saved(path) {
    try {
      const data = await readFile(path)
      // An empty file remembers that nothing was found.
      if (data.length) return {data,type:'image/jpeg'}
      if (now()-(await stat(path)).mtimeMs<forgotten) return null
    } catch { /* Never looked for. */ }
  }
  async function run() {
    if (busy) return
    busy = true
    while (line.length) {
      const {about,path,yes,no} = line.pop()
      try {
        const found = await find(about)
        await writeFile(path+'.tmp',found?.data??'')
        await rename(path+'.tmp',path)
        yes(found)
      } catch (error) {no(error)}
      await wait(gap)
    }
    busy = false
  }
  return async function cover(fields) {
    const about = subject(fields)
    if (!about) return
    const key = createHash('sha256').update(JSON.stringify([plain(about.artist),plain(about.album||about.title)])).digest('hex')
    const path = join(folder,key+'.jpg')
    if (!jobs.has(key)) {
      const job = saved(path).then(old=>old!==undefined ? old??undefined : new Promise((yes,no)=>{
        line.push({about,path,yes,no})
        // Rows passed quickly are left for the next time.
        if (line.length>most) line.shift().no(Error('later'))
        void run()
      }))
      jobs.set(key,job)
      void job.catch(()=>{}).finally(()=>jobs.delete(key))
    }
    return jobs.get(key)
  }
}
module.exports = {createArtwork,subject,choose}
