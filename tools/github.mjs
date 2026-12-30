// Copiază într-un director separat fișierele care pot ajunge pe GitHub. Nu folosește Git și nu publică nimic.
//   npm run github                       copiază în ../NOCTACT-github
//   npm run github -- alt/director       copiază în alt loc
//   npm run github -- --lista            arată fișierele, fără să copieze
//   npm run github -- --suprascrie       înlocuiește și ce ai modificat tu în copie
import { existsSync } from 'node:fs'
import { homedir, userInfo } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { brokenLinks, copy, gather, inside, privacy } from './github/files.mjs'

// Ce pleacă pe GitHub. Un fișier nou din rădăcină rămâne pe dinafară până îl adaugi aici.
const wanted = ['apps','docs','examples','extensions','packages','tests','tools',
  'index.html','package.json','package-lock.json','tsconfig.json','README.md','LICENSE','.gitignore']
// Notițe de lucru. Șterge un rând ca să publici și fișierul respectiv.
const kept = ['docs/analiza-0.12.0.md','docs/android.md','docs/audit-0.37.0.md','docs/console.md','docs/context-deckforge.md',
  'docs/decisions.md','docs/discutie_next.md','docs/extensii.md','docs/plan.md','docs/rezumat.md','docs/smart-dj.md']

const root = fileURLToPath(new URL('../',import.meta.url))

export function run(args,{from=root,say=console.log,home=homedir(),user=userInfo().username}={}) {
  const flags = args.filter(arg=>arg.startsWith('--')), [place] = args.filter(arg=>!arg.startsWith('--'))
  const unknown = flags.find(flag=>!['--lista','--suprascrie'].includes(flag))
  if (unknown) return say('Opțiune necunoscută: '+unknown),1
  const target = place ? resolve(place) : join(dirname(resolve(from)),'NOCTACT-github')
  if (inside(from,target) || inside(target,from)) return say('Alege un director din afara proiectului.'),1
  const files = gather(from,wanted,kept)
  const size = (files.reduce((sum,file)=>sum+file.size,0)/2**20).toFixed(1)
  if (flags.includes('--lista')) {
    for (const {path} of files) say(path)
    return say(`${files.length} fișiere, ${size} MB. Nu am copiat nimic.`),0
  }
  const found = privacy(files,{home,user})
  if (found.length) {
    say('Nu am copiat nimic. Am găsit date care par personale:')
    for (const {path,line,what} of found) say(`  ${path}:${line}  ${what}`)
    return 1
  }
  const result = copy(files,target,flags.includes('--suprascrie'))
  if (result.refused) return say('Directorul '+target+' conține altceva. Alege unul gol sau o copie făcută de acest script.'),1
  say(`${files.length} fișiere, ${size} MB în ${target}`)
  say(`Copiate acum: ${result.copied}. Neschimbate: ${files.length-result.copied-result.changed.length}.`)
  const list = (title,paths)=>{
    if (!paths.length) return
    say('\n'+title)
    for (const path of paths) say('  '+path)
  }
  list('Modificate de tine în copie, deci lăsate așa (--suprascrie le înlocuiește):',result.changed)
  list('Doar în copie. Șterge-le tu dacă nu mai sunt necesare:',result.extra)
  list('Legături către fișiere care nu pleacă pe GitHub:',brokenLinks(files))
  if (!existsSync(join(target,'LICENSE'))) say('\nLipsește LICENSE. Fără licență, alții nu au voie să folosească sau să modifice codul.')
  return 0
}

if (process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) process.exitCode = run(process.argv.slice(2))
