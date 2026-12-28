// Brings the FFmpeg that travels in the Windows installer: a build under LGPL, with MP3 encoding.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const site = 'https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/'
const name = 'ffmpeg-n8.1-latest-win64-lgpl-shared-8.1'
const cache = 'node_modules/.cache/deckforge/'
const zip = cache+name+'.zip', unpacked = cache+'unpacked', ready = cache+'ffmpeg'

async function get(file) {
  const answer = await fetch(site+file)
  if (!answer.ok) throw Error(file+': '+answer.status)
  return Buffer.from(await answer.arrayBuffer())
}
if (existsSync(join(ready,'LICENSE.txt'))) console.log('FFmpeg pentru Windows este deja pregătit.')
else {
  mkdirSync(cache,{recursive:true})
  // The published build changes daily, so its checksum is read each time.
  const expected = (await get('checksums.sha256')).toString().split('\n')
    .map(line=>line.trim().split(/\s+/)).find(([,file])=>file===name+'.zip')?.[0]
  const digest = data=>createHash('sha256').update(data).digest('hex')
  if (!expected) throw Error('Lipsește suma de control pentru '+name)
  if (!existsSync(zip) || digest(readFileSync(zip))!==expected) {
    const data = await get(name+'.zip')
    if (digest(data)!==expected) throw Error('Suma de control nu corespunde pentru '+name)
    writeFileSync(zip,data)
  }
  for (const folder of [unpacked,ready]) rmSync(folder,{recursive:true,force:true})
  mkdirSync(unpacked)
  if (process.platform==='win32') execFileSync('tar',['-xf',zip,'-C',unpacked])
  else execFileSync('unzip',['-q',zip,'-d',unpacked])
  const from = join(unpacked,name)
  mkdirSync(ready)
  for (const file of readdirSync(join(from,'bin'))) if (file!=='ffplay.exe') cpSync(join(from,'bin',file),join(ready,file))
  // Last, because its presence means that everything is in place.
  cpSync(join(from,'LICENSE.txt'),join(ready,'LICENSE.txt'))
  rmSync(unpacked,{recursive:true})
  console.log('FFmpeg pentru Windows este pregătit.')
}
