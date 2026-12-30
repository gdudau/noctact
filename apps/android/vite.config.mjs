import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const root = fileURLToPath(new URL('../../',import.meta.url))
const own = name=>root+'packages/android/'+name

const keeper = name=>own('keeper/'+name)
// On a computer an extension is a text for another process. Here the two that come with the application are modules.
const services = {name:'services',transform(code,id) {
  if (/\/extensions\/[^/]+\/index\.js$/.test(id)) return {code:code+'\nexport {activate}\n',map:null}
}}

// The same interface as on a computer. The library modules of the desktop find SQLite and paths in packages/android.
export default defineConfig({
  root,
  base:'./',
  plugins:[services],
  resolve:{alias:[
    {find:'node:sqlite',replacement:own('sqlite.ts')},
    {find:'node:path',replacement:own('path.ts')},
    {find:'node:url',replacement:own('url.ts')},
    {find:'node:fs',replacement:keeper('files.ts')},
    {find:'node:crypto',replacement:keeper('crypto.ts')},
    {find:'node:net',replacement:keeper('net.ts')},
    // What belongs to a computer: the process of an extension and the files of its tracks.
    {find:/^\.\.\/extension-host\/resident\.cjs$/,replacement:keeper('resident.ts')},
    {find:/^\.\/copies\.cjs$/,replacement:keeper('copies.ts')}
  ]},
  build:{
    outDir:root+'node_modules/.cache/noctact-android/www',
    emptyOutDir:true,
    target:'chrome116',
    commonjsOptions:{include:[/\.cjs$/,/node_modules/],transformMixedEsModules:true},
    rollupOptions:{input:[root+'apps/android/index.html',root+'apps/android/keeper.html']}
  }
})
