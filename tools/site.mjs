// Reface docs/demo: versiunea de browser a consolei, folosită de pagina de prezentare de pe GitHub Pages.
//   npm run site
// Rulează-l după fiecare versiune nouă, apoi copiază proiectul cu npm run github.
import { copyFileSync, cpSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const from = fileURLToPath(new URL('../dist/',import.meta.url)), to = fileURLToPath(new URL('../docs/demo/',import.meta.url))
rmSync(to,{recursive:true,force:true})
// NOCTACT.html holds everything in one file, and there the audio worklets cannot load.
cpSync(from,to,{recursive:true,filter:path=>!path.endsWith('NOCTACT.html')})
// Two tracks wait on the decks, so the visitor does not open an empty console.
copyFileSync(new URL('./site/start.js',import.meta.url),join(to,'start.js'))
const page = join(to,'index.html'), html = readFileSync(page,'utf8')
if (!html.includes('<script type="module"')) throw Error('Pagina demo-ului nu mai are scriptul aplicației.')
writeFileSync(page,html.replace('<script type="module"','<link rel="icon" href="../assets/mark.svg">\n  <script src="./start.js"></script>\n  <script type="module"'))
const size = readdirSync(to,{recursive:true}).reduce((sum,path)=>sum+statSync(join(to,path)).size,0)
console.log(`docs/demo: ${(size/2**20).toFixed(1)} MB`)
