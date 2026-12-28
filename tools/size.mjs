import { readFileSync, writeFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { fileURLToPath } from 'node:url'
import { scan, audit, limit } from './audit.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const path = new URL('./limits.json',import.meta.url)
const baseline = JSON.parse(readFileSync(path,'utf8'))
const files = scan(root)
const {errors,next} = audit(files,baseline)
console.log('Audit de dimensiune a fișierelor — clichetul anti-monolit')
console.log(Object.keys(files).length+' fișiere • '+limit+' linii • 12 KiB')
for (const [name, size] of Object.entries(files).sort((a,b)=>b[1].lines-a[1].lines).slice(0,5)) {
  console.log(size.lines, name)
}
if (errors.length) {
  console.error(errors.join('\n'))
  process.exitCode = 1
} else if (!isDeepStrictEqual(next,baseline)) {
  writeFileSync(path,JSON.stringify(next,null,2)+'\n')
  console.log('Am redus limitele pentru excepțiile existente.')
}
