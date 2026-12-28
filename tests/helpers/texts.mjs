import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'

function sources(folder) {
  return readdirSync(folder,{withFileTypes:true}).flatMap(entry=>{
    const path = join(folder,entry.name)
    if (entry.isDirectory()) return entry.name==='language' || entry.name==='extension-sdk' ? [] : sources(path)
    return /\.(?:tsx?|cjs|mjs)$/.test(path) ? [path] : []
  })
}
// Every text that the code gives to the dictionary, with the files that use it.
export function used() {
  const found = new Map(), unclear = []
  for (const path of [...sources('packages'),...sources('apps')]) {
    const kind = path.endsWith('x') ? ts.ScriptKind.TSX : path.endsWith('ts') ? ts.ScriptKind.TS : ts.ScriptKind.JS
    const file = ts.createSourceFile(path,readFileSync(path,'utf8'),ts.ScriptTarget.Latest,true,kind)
    const visit = node=>{
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
        const name = node.expression.text
        const plural = name==='plural'
        const key = node.arguments[plural ? 3 : 0]
        if (plural || ['tr','word','pieces'].includes(name)) {
          if (key && ts.isStringLiteral(key)) {
            const entry = found.get(key.text)??{plural,files:new Set()}
            entry.files.add(path)
            found.set(key.text,entry)
          } else if (name!=='tr') unclear.push(path+': '+node.getText().slice(0,80))
        }
      }
      ts.forEachChild(node,visit)
    }
    visit(file)
  }
  return {found,unclear}
}
