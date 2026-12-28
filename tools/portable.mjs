import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const read = path => readFileSync('dist/'+path,'utf8').replace(/\r\n?/g,'\n')
const page = read('index.html')
const script = /<script [^>]*src="([^"]+)"[^>]*><\/script>/
const style = /<link [^>]*href="([^"]+.css)"[^>]*>/
const js = read(page.match(script)[1]).replace(/<\/script/gi,'<\\/script')
const sheet = page.match(style)[1]
// One file has no neighbours, so the typefaces travel inside it.
const css = read(sheet).replace(/url\(([^)]+\.woff2)\)/g,(_,file)=>
  'url(data:font/woff2;base64,'+readFileSync('dist/assets/'+file.split('/').pop()).toString('base64')+')')
const digest = createHash('sha256').update(js).digest('base64')
const portable = page.replace(script,'')
  .replace("connect-src 'self' deckmedia: ws://127.0.0.1:*", "connect-src 'none'; font-src data:; script-src 'sha256-"+digest+"'")
  .replace(style,()=>'<style>'+css+'</style>')
  .replace('</body>',()=>'<script type="module">'+js+'</script></body>')
writeFileSync('dist/NOCTACT.html',portable)
// The address of the development server has no place in the application.
writeFileSync('dist/index.html',page.replace(' ws://127.0.0.1:*',''))
