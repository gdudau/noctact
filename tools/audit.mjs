import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const ignored = new Set(['node_modules','dist','coverage','release','.git','out','.vite'])
const tooling = new Set(['.agents','.claude/skills','skills-lock.json'])
// npm run site copies the bundle into docs/demo.
const built = new Set(['docs/demo'])
const generated = new Set(['package-lock.json','pnpm-lock.yaml','yarn.lock'])
const source = /\.(?:[cm]?[jt]sx?|css|scss|less|html|json|ya?ml|rs|py|sh|vue|svelte|cpp|h|wasm\.wat)$/i
export const limit = 200

export function scan(root, prefix = '', files = {}) {
  for (const item of readdirSync(join(root,prefix), {withFileTypes:true})) {
    const name = prefix + item.name
    if (tooling.has(name) || built.has(name)) continue
    if (item.isDirectory() && !ignored.has(item.name)) scan(root, name+'/', files)
    if (!item.isFile() || generated.has(item.name) || !source.test(name)) continue
    const text = readFileSync(join(root,name),'utf8').replace(/\r\n?/g,'\n')
    files[name] = {
      lines: text ? text.split('\n').length - Number(text.endsWith('\n')) : 0,
      bytes: Buffer.byteLength(text)
    }
  }
  return files
}

export function audit(files, baseline) {
  const errors = []
  const next = {}
  for (const [name, {lines,bytes}] of Object.entries(files)) {
    const ceiling = baseline[name] ?? limit
    if (lines > ceiling) errors.push(name+' — '+lines+' linii, maxim '+ceiling)
    if (bytes > 12288) errors.push(name+' — '+bytes+' octeți, maxim 12288')
    if (lines > limit) next[name] = lines
  }
  for (const [name, previous] of Object.entries(baseline)) {
    if (!Number.isInteger(previous) || previous <= limit) errors.push('Limită invalidă pentru '+name)
  }
  return {errors, next}
}
