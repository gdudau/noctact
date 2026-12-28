import { copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { dirname, join, posix, relative, isAbsolute, sep } from 'node:path'

const never = new Set(['node_modules','dist','release','.git','.agents','.claude','graphify-out','.DS_Store'])
const secret = /\.(env|pem|key|p12|pfx|db|sqlite|log)$|^\.env/i
const ignored = ['node_modules/','dist/','release/','graphify-out/','.agents/','.claude/','*.log','.env*','.DS_Store','']

export function inside(parent,child) {
  const way = relative(parent,child)
  return !way || !isAbsolute(way) && way.split(sep)[0]!=='..'
}

// Links are left out, because they may lead outside the project.
export function gather(root,wanted,kept=[]) {
  const files = []
  function visit(path) {
    const name = posix.basename(path), full = join(root,path)
    if (never.has(name) || secret.test(name) || kept.includes(path)) return
    const info = lstatSync(full,{throwIfNoEntry:false})
    if (info?.isDirectory()) for (const next of readdirSync(full).sort()) visit(path+'/'+next)
    else if (info?.isFile()) files.push({path,full,size:info.size})
  }
  wanted.forEach(visit)
  return files
}

const escape = text=>text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
// Addresses that belong to nobody are common in tests and settings.
const invented = /@(?:[\w-]+\.)*(?:invalid|example|test|localhost|example\.(?:com|org|net))$/i
// Everything is read as bytes, so a picture that remembers a path is found too.
export function privacy(files,{home,user}) {
  const rules = [
    [new RegExp(escape(home)+'(?![\\w-])','g'),'calea directorului tău personal'],
    [/-----BEGIN [A-Z ]*PRIVATE KEY-----/g,'cheie privată'],
    [/\b(?:gh[pousr]_\w{30,}|github_pat_\w{30,}|sk-[\w-]{30,}|AKIA[A-Z0-9]{16})\b/g,'cheie de acces']
  ]
  // A very short name, such as dj, would be found everywhere.
  // The address of the project on GitHub contains it on purpose.
  if (user.length>3) rules.push([new RegExp('(?<![\\w-]|github\\.com/|github:)'+escape(user)+'(?!\\.github\\.io|[\\w-])','gi'),'numele tău de utilizator'])
  const mail = /[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}\b/gi
  return files.flatMap(({path,full})=>{
    const bytes = readFileSync(full), binary = bytes.includes(0), text = bytes.toString(binary ? 'latin1' : 'utf8')
    const at = index=>binary ? 1 : text.slice(0,index).split('\n').length
    const found = rules.flatMap(([rule,what])=>[...text.matchAll(rule)].map(match=>({path,line:at(match.index),what})))
    if (!binary && path!=='package-lock.json') for (const match of text.matchAll(mail))
      if (!invented.test(match[0])) found.push({path,line:at(match.index),what:'adresă de e-mail'})
    return found
  })
}

const same = (a,b)=>statSync(a).size===statSync(b).size && readFileSync(a).equals(readFileSync(b))
// A copy keeps the time of the original. A later time means that it was edited in the copy.
export function copy(files,target,replace=false) {
  const present = existsSync(target) ? readdirSync(target).filter(name=>name!=='.git') : []
  const own = present.length && existsSync(join(target,'package.json')) &&
    /"name":\s*"noctact"/.test(readFileSync(join(target,'package.json'),'utf8'))
  // An empty repository from GitHub may already hold these.
  const fresh = present.every(name=>/^(readme(\.md)?|license(\.\w+)?|\.gitignore|\.gitattributes|\.github)$/i.test(name))
  if (!own && !fresh) return {refused:true}
  const changed = []
  let copied = 0
  for (const {path,full} of files) {
    const place = join(target,path), {atime,mtime} = statSync(full)
    if (existsSync(place)) {
      if (same(full,place)) continue
      if (!replace && statSync(place).mtimeMs>mtime.getTime()+1000) {
        changed.push(path)
        continue
      }
    }
    mkdirSync(dirname(place),{recursive:true})
    copyFileSync(full,place)
    utimesSync(place,atime,mtime)
    copied++
  }
  const ignore = join(target,'.gitignore')
  if (!existsSync(ignore)) writeFileSync(ignore,ignored.join('\n'))
  const known = new Set(files.map(({path})=>path))
  const extra = gather(target,readdirSync(target)).map(({path})=>path)
    .filter(path=>!known.has(path) && !/^(LICENSE|\.gitignore|\.gitattributes|\.github\/)/i.test(path))
  return {copied,changed,extra}
}

export function brokenLinks(files) {
  const known = files.map(({path})=>path)
  return files.filter(({path})=>path.endsWith('.md')).flatMap(({path,full})=>
    [...readFileSync(full,'utf8').matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)].map(match=>match[1])
      .filter(link=>!/^[a-z]+:/i.test(link))
      .map(link=>[link,posix.normalize(posix.join(posix.dirname(path),decodeURI(link))).replace(/\/$/,'')])
      .filter(([,place])=>!known.some(file=>file===place || file.startsWith(place+'/')))
      .map(([link])=>path+' → '+link))
}
